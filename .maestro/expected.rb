# QA1 (simulator tests and walkthrough reports): the figures a flow should see,
# read from the server's own services for the test user, after bin/e2e has set
# the flow's demo state. bin/e2e runs it inside bb-server:
#
#   E2E_USER_EMAIL=… bin/rails runner ../bb-client/.maestro/expected.rb <flow>
#
# It prints KEY=VALUE lines (no "$"), rounded the way the app shows them
# (utils/money.ts): left and the allowance rounded down, amounts still needed
# rounded up, exact figures with cents. The flows assert these on screen and the
# report quotes them, so a run checks the screen against the server, on any date.
# Prints no names, emails or transaction text.

def commas(int) = int.to_s.reverse.scan(/\d{1,3}/).join(",").reverse
def down(v) = commas([BigDecimal(v.to_s).floor, 0].max)
def up(v) = commas(BigDecimal(v.to_s).abs.ceil)
def exact(v)
  whole, cents = format("%.2f", BigDecimal(v.to_s).abs).split(".")
  "#{commas(whole)}.#{cents}"
end

flow = ARGV.first.to_s
user = User.find_by_email_ci(ENV.fetch("E2E_USER_EMAIL")) or abort("no test user (sign in once on the simulator)")
abort("not a demo account") unless Demo::Account.demo?(user.email)
today = UserClock.today(user)
out = { "MONTH" => today.strftime("%B") }

case flow
when "home"
  l = WeeklyOutlook.call(user)[:left_to_spend]
  out.merge!("LEFT" => down(l[:left]), "ALLOWANCE" => down(l[:allowance]),
             "WEEK_SPENT" => exact(l[:spent]), "WEEK_ALLOWANCE" => exact(l[:allowance]), "WEEK_LEFT" => exact(l[:left]))
when "plan"
  dining = Category.find_by!(slug: "dining-out")
  month = SpendingAnalytics.budget_vs_actual(user, month: today.beginning_of_month)
  line = month[:categories].find { |c| c[:category] == "dining-out" } or abort("no Dining Out budget in this state")
  budget = BigDecimal(line[:budget].to_s)
  raise "Dining Out budget isn't whole dollars" unless budget.frac.zero?

  raised = budget + 10
  car = user.goals.find_by!(name: "Car fund")
  goal = GoalCalculator.for(car).call
  out.merge!("DINING_BUDGET" => commas(budget.to_i), "DINING_SPENT" => exact(line[:spent]), "DINING_OVER" => up(line[:remaining]),
             "DINING_BUDGET_NEW" => commas(raised.to_i),
             "DINING_WEEKLY_NEW" => down(SpendingAnalytics.category_context(user, dining, amount: raised)[:weekly_equivalent]),
             "CAR_SAVED" => down(goal[:saved]), "CAR_TARGET" => down(goal[:target]), "CAR_WEEKLY" => up(goal[:needed_per_week]),
             "CAR_PERCENT" => goal[:percent].to_s)
  # Plan → Bills writes "Monthly · 3rd" from the bill's day (utils/plan.ts ordinal); the demo Rent moves with today.
  rent = user.obligations.find_by!(name: "Rent")
  out.merge!("RENT_DAY" => (rent.day_of_month || rent.first_due_on.day).ordinalize)
  debt = GoalCalculator.for(user.goals.find_by!(name: "Pay off the card")).call
  out.merge!("DEBT_LEFT" => up(debt[:balance]), "DEBT_INTEREST" => exact(debt[:interest_this_month]),
             "DEBT_PAYOFF" => Date.parse("#{debt.dig(:payoff, :payoff_month)}-01").strftime("%b %Y"))
when "coach", "coach-no-plan"
  # C4: the dining-out starter must quote this month's Dining Out total exactly
  # (the coach's figure check only lets tool values through).
  dining = Category.find_by!(slug: "dining-out")
  spent = SpendingAnalytics.summary(user, from: today.beginning_of_month, to: today, category: dining)[:total_spent]
  out.merge!("DINING_MONTH" => exact(spent))
when "activity-by-coach"
  # Client #22: the newest "by coach" row whose merchant has other "by coach"
  # rows, so the sheet shows "Also updates N other rows from <merchant>".
  coach_rows = user.transactions.joins(:account).merge(Account.active)
                   .where(categorization_source: "ai", needs_review: false).order(posted_on: :desc, id: :desc).to_a
  by_key = coach_rows.group_by { |t| Categorization::MerchantKey.for(t.normalized_description) }
  with_siblings = coach_rows.select { |t| by_key[Categorization::MerchantKey.for(t.normalized_description)].size > 1 }
  # A spending row reads most naturally in the walkthrough; any row will do otherwise.
  row = with_siblings.find { |t| t.amount.negative? } || with_siblings.first or abort("no merchant with two by-coach rows")
  current = row.category
  alternative = Categorization::Review.alternatives_for(user, row).first or abort("no alternative category")
  count = Categorization::Correction.preview(user:, transaction: row, category: alternative)
  out.merge!("BC_ROW" => Regexp.escape(row.description), "BC_ROW_TEXT" => row.description, "BC_CURRENT" => current.name, "BC_ALT" => alternative.name,
             "BC_N" => count.to_s, "BC_MERCHANT" => Regexp.escape(row.description))
when "first-run", "setup-card", "readme"
  # A true first run: nothing to read yet (the flow imports the data itself).
else
  abort("unknown flow #{flow.inspect}")
end
out.each { |k, v| puts "#{k}=#{v}" }
