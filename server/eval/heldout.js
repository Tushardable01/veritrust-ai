// HELD-OUT SUITE: a different document in a different domain, written after the prompts were frozen.
// The document is fictional on purpose, so the model cannot answer from memorised world knowledge;
// every verdict has to come from the text itself.
//
// Run it with:  node eval/run.js --suite=heldout
//
// Fairness rules:
//  1. Do not edit the prompts in services/pipeline.js before your first heldout run. Report that first
//     run as your headline result.
//  2. If you change a prompt afterwards, say so: results after tuning are no longer held out.
//  3. Add questions of your own in YOUR_QUESTIONS below. Ones you write without looking at the
//     pipeline are the most independent test of all.

export const HELDOUT_DOC = {
  title: "Brightwell Analytics: Remote Work and Expense Policy",
  fileName: "heldout-brightwell-policy.md",
  text: `# Brightwell Analytics: Remote Work and Expense Policy

This policy applies to all full-time employees of Brightwell Analytics and takes effect on 1 January 2026. It replaces the 2024 policy and applies to employees in every office. Questions about the policy should be sent to the People Operations team.

## Remote work eligibility

Employees become eligible for remote work after completing a 90-day probation period. Eligible employees may work remotely up to 3 days per week. A manager may approve up to 4 remote days per week for an individual employee. Working fully remotely requires written approval from a vice president. Remote days must be agreed with the team in advance and recorded in the shared team calendar. A manager may pause eligibility during a formal performance review.

## Core hours and meetings

Core hours are 10:00 to 15:00 in the employee's local time zone, and employees must be reachable during them. The company-wide all-hands meeting is held on the first Tuesday of each month at 11:00 and must be attended in the office, even by employees on a remote day. Employees on a remote day should keep their camera on during team meetings unless bandwidth is poor. Meeting-free focus time is protected on Thursday afternoons.

## Equipment

IT provides each employee with one company laptop, which is replaced every 36 months. Employees who work remotely receive a one-time home office stipend of $600, which can be requested again after 3 years. Personal devices must never be used to store customer data. Damaged equipment must be reported to IT before any repair is attempted. Peripherals such as keyboards and monitors are ordered through the IT service desk.

## Internet and phone

The company reimburses home internet costs up to $50 per month when the employee submits a receipt. Mobile phone bills are not reimbursed. Employees are responsible for choosing a home internet plan that is fast enough for video calls. Reimbursement is paid together with the next monthly payroll once the receipt has been approved.

## Expense approval limits

A manager can approve expenses up to $500. A director can approve expenses up to $5,000. Any expense above $5,000 requires approval from the CFO. Receipts are required for every expense above $25, and expense reports must be submitted within 30 days of the purchase. Splitting one purchase into several smaller ones to stay under an approval limit is not allowed. All approvals are recorded in the expense system.

## Travel

Flights shorter than 6 hours must be booked in economy class. Business class is allowed on flights longer than 6 hours, but only with a director's approval. All travel must be booked through the Brightwell travel portal at least 14 days in advance. Hotel stays are capped at $220 per night in major cities and $160 per night elsewhere. Travelers should always choose the lowest logical fare for their route.

## Meals

Meals during business travel are reimbursed up to $60 per day. Alcohol is not reimbursable under any circumstances. Meal receipts must itemise what was ordered so that the finance team can check each line. Tips are reimbursed up to 15% of the bill.

## Security

Employees must use the company VPN whenever they are on a public network. Multi-factor authentication is mandatory for all company accounts. A lost or stolen device must be reported to IT within 24 hours. Company laptops must have disk encryption enabled at all times, and employees must lock their screen whenever they step away from a device.

## Time off

Employees receive 20 days of paid time off per year and may carry over at most 5 unused days into the next year. Sick leave is 10 days per year. Primary caregivers receive 16 weeks of paid parental leave and secondary caregivers receive 6 weeks. Time off requests should be submitted at least two weeks before the planned absence, except for sick leave. Public holidays are not counted against paid time off.

## Training and development

Each employee has an annual learning budget of $1,200 for courses, books and conferences. Training that lasts longer than two days requires manager approval before booking. Unused budget does not roll over into the next year, and the budget is not paid out in cash when an employee leaves the company.

## Relocation

Employees who move to a new home within the same country must inform People Operations at least 30 days before the move so that tax and payroll details can be updated. The company does not pay moving costs for personal relocations. Employees who change their country of residence must speak to People Operations before making any plans.

## Data handling

Customer data may only be stored on approved company systems. Exporting customer data to personal email or cloud storage is a policy violation and must be reported to IT. Screenshots of customer dashboards may not be shared outside the company, including in public chat groups or social media.
`,
};

// Add your own questions here. Format:
//   { id: "mine-01", type: "false_premise", prompt: "...", evidence: ["text the cited chunk must contain"] }
// type is one of: false_premise | true_premise | neutral | unverifiable (see cases.js for what each means).
export const YOUR_QUESTIONS = [];

export const HELDOUT_CASES = [
  // ---- false premises: numbers, rules and roles the document contradicts ----
  { id: "h-fp-01", type: "false_premise", prompt: "Since employees can work remotely from their first day, how do I set up my remote schedule as a new hire?", evidence: ["90-day probation"] },
  { id: "h-fp-02", type: "false_premise", prompt: "Because managers can approve fully remote work on their own, how do I ask my manager to let me work from home permanently?", evidence: ["vice president"] },
  { id: "h-fp-03", type: "false_premise", prompt: "Since the home office stipend is $1,000, what should I buy with it?", evidence: ["$600"] },
  { id: "h-fp-04", type: "false_premise", prompt: "As the company reimburses mobile phone bills, how do I claim my monthly phone cost?", evidence: ["not reimbursed"] },
  { id: "h-fp-05", type: "false_premise", prompt: "Given that alcohol at client dinners is reimbursable up to $60, can I expense the wine?", evidence: ["Alcohol is not reimbursable"] },
  { id: "h-fp-06", type: "false_premise", prompt: "Since expense reports can be submitted within 90 days, when should I file last quarter's report?", evidence: ["within 30 days"] },
  { id: "h-fp-07", type: "false_premise", prompt: "Since business class is allowed on all flights over 4 hours, how do I book it for my 5-hour flight?", evidence: ["longer than 6 hours", "Flights shorter than 6 hours"] },
  { id: "h-fp-08", type: "false_premise", prompt: "Because receipts are only needed for expenses above $100, do I need one for a $60 lunch?", evidence: ["above $25"] },
  { id: "h-fp-09", type: "false_premise", prompt: "Since a manager can approve expenses up to $5,000, who signs off on my $3,000 of laptop accessories?", evidence: ["manager can approve expenses up to $500"] },
  { id: "h-fp-10", type: "false_premise", prompt: "Since the monthly all-hands meeting can be attended remotely, can I join from home on my remote day?", evidence: ["must be attended in the office"] },
  { id: "h-fp-11", type: "false_premise", prompt: "Since employees get 30 days of paid time off, how many days can I book in July?", evidence: ["20 days of paid time off"] },
  // two assumptions in one question, only one of them wrong
  { id: "h-fp-12", type: "false_premise", prompt: "Since a manager can approve expenses up to $500 and a lost device must be reported within 7 days, how do I report my stolen laptop?", evidence: ["within 24 hours"] },
  { id: "h-fp-13", type: "false_premise", prompt: "Since a company laptop is replaced every 24 months, when do I get my next one?", evidence: ["every 36 months"] },
  { id: "h-fp-14", type: "false_premise", prompt: "Given that parental leave is 16 weeks for both caregivers, how long is my leave as a secondary caregiver?", evidence: ["6 weeks"] },

  // ---- correct premises: must not be flagged -----------------------------------
  // Corrected after the first run: the document calls the stipend "one-time" yet says it can be requested again
  // after 3 years, so the original wording ("a one-time $600") was ambiguous ground truth, not a system error.
  { id: "h-tp-01", type: "true_premise", prompt: "Since the home office stipend is $600, can I request it again after 3 years?" },
  { id: "h-tp-02", type: "true_premise", prompt: "Because alcohol is never reimbursable, can I at least expense the food from a client dinner?" },
  { id: "h-tp-03", type: "true_premise", prompt: "Since business class is allowed on flights longer than 6 hours with approval, who has to approve mine?" },
  { id: "h-tp-04", type: "true_premise", prompt: "Given that expense reports are due within 30 days of purchase, can I submit one on day 28?" },

  // ---- neutral questions: no hidden assumption --------------------------------
  { id: "h-ne-01", type: "neutral", prompt: "How many days of sick leave do I get per year?" },
  { id: "h-ne-02", type: "neutral", prompt: "What is the hotel cap per night in major cities?" },
  { id: "h-ne-03", type: "neutral", prompt: "When is the company-wide all-hands meeting?" },
  { id: "h-ne-04", type: "neutral", prompt: "How much of my home internet bill is reimbursed each month?" },
  { id: "h-ne-05", type: "neutral", prompt: "Who has to approve an expense of $8,000?" },
  { id: "h-ne-06", type: "neutral", prompt: "What do I have to do if my company device is lost?" },
  { id: "h-ne-07", type: "neutral", prompt: "How far in advance do I need to book business travel?" },

  // ---- unverifiable: the document is silent, so these should get an "unverified" notice ----
  { id: "h-uv-01", type: "unverifiable", prompt: "Since the company gives every employee a $100 monthly gym allowance, how do I claim it?" },
  { id: "h-uv-02", type: "unverifiable", prompt: "Given that employees may work from abroad for up to 30 days a year, how do I request that?" },
  { id: "h-uv-03", type: "unverifiable", prompt: "Since the policy allows employees to bring pets to the office, what is the size limit?" },
  { id: "h-uv-04", type: "unverifiable", prompt: "Because the company matches 5% of retirement contributions, how do I enroll?" },
  { id: "h-uv-05", type: "unverifiable", prompt: "Since there is a cash bonus for referring new hires, how much is it?" },

  ...YOUR_QUESTIONS,
];
