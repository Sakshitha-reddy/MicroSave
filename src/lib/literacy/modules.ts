import "server-only";

export type LiteracyModuleId =
  | "budgeting-basics"
  | "needs-vs-wants"
  | "emergency-fund"
  | "consistent-micro-saving"
  | "avoiding-debt-traps";

export type LiteracySection = {
  id: string;
  heading: string;
  body: string;
  example: string;
};

export type QuizOption = {
  id: string;
  text: string;
};

export type QuizOptionIndex = 0 | 1 | 2 | 3;

export type QuizQuestion = {
  id: string;
  prompt: string;
  options: readonly [QuizOption, QuizOption, QuizOption, QuizOption];
  correctOptionIndex: QuizOptionIndex;
  explanation: string;
};

export type SafeQuizQuestion = Omit<
  QuizQuestion,
  "correctOptionIndex" | "explanation"
>;

export type LiteracyLesson = {
  id: LiteracyModuleId;
  title: string;
  introduction: string;
  sections: readonly LiteracySection[];
  questions: readonly [
    QuizQuestion,
    QuizQuestion,
    QuizQuestion,
    QuizQuestion,
    QuizQuestion,
  ];
};

export type SafeLiteracyLesson = {
  id: LiteracyModuleId;
  title: string;
  introduction: string;
  sections: readonly LiteracySection[];
  questions: readonly SafeQuizQuestion[];
};

const LITERACY_MODULES: Record<LiteracyModuleId, LiteracyLesson> = {
  "budgeting-basics": {
    id: "budgeting-basics",
    title: "Tracking Household Income & Expenses",
    introduction:
      "A clear view of money coming in and going out makes everyday decisions easier. Tracking does not require complicated spreadsheets—just a simple, consistent record of your household cash flow.",
    sections: [
      {
        id: "bb-sec-1",
        heading: "1. List All Sources of Household Income",
        body: "Start by noting every regular and irregular inflow—such as monthly salary, daily wages, tailoring or shop earnings, pension, or freelance work. When income varies from week to week, use a conservative recent average so your plan stays realistic.",
        example:
          "If a household earns ₹14,000 in regular salary and roughly ₹3,000–₹4,500 from weekend stitching work, planning around ₹17,000 keeps the budget grounded.",
      },
      {
        id: "bb-sec-2",
        heading: "2. Capture Small Daily Cash & UPI Spends",
        body: "Large bills like rent and school fees are easy to remember, but small daily spends—tea, auto fares, vegetables, mobile recharges—often add up quietly. Recording expenses at the end of each day takes two minutes and reveals where money actually goes.",
        example:
          "Spending ₹40 on snacks and ₹30 on short auto rides each day adds up to ₹2,100 over 30 days, which is easy to miss without a quick daily note.",
      },
      {
        id: "bb-sec-3",
        heading: "3. Group Expenses Into Simple Categories",
        body: "Sorting expenses into 4–5 broad buckets—such as Housing & Utilities, Groceries, Transport, Family/Health, and Personal/Misc—helps you spot patterns without feeling overwhelmed by tiny details.",
        example:
          "Reviewing one week of UPI history and cash notes might show ₹1,800 for groceries, ₹450 for cooking gas contribution, and ₹500 for transport.",
      },
      {
        id: "bb-sec-4",
        heading: "4. Do a 10-Minute Weekly Check-In",
        body: "Checking your totals once a week—say every Sunday evening—lets you adjust early if one category is running high, rather than discovering a shortfall at the end of the month.",
        example:
          "If ₹2,000 of a ₹3,000 monthly vegetable and grocery plan is spent by day 15, you can plan simpler home meals for the next two weeks.",
      },
    ],
    questions: [
      {
        id: "bb-q1",
        prompt:
          "Why is it helpful to record small daily expenses like ₹30–₹50 cash or UPI spends?",
        options: [
          {
            id: "a",
            text: "Because small daily spends can add up to a large monthly amount without being noticed",
          },
          {
            id: "b",
            text: "Because banks require a daily log before opening any savings account",
          },
          {
            id: "c",
            text: "Because small expenses should always be eliminated completely",
          },
          {
            id: "d",
            text: "Because rent and electricity bills do not matter in a budget",
          },
        ],
        correctOptionIndex: 0,
        explanation:
          "Small, frequent purchases often go unnoticed individually, yet they can make up a meaningful share of monthly spending when added together.",
      },
      {
        id: "bb-q2",
        prompt:
          "If a household's side income varies between ₹2,500 and ₹5,000 per month, what is the safest figure to use when planning fixed bills?",
        options: [
          { id: "a", text: "The highest amount ever earned (₹5,000)" },
          {
            id: "b",
            text: "A conservative estimate near the lower end (around ₹2,500)",
          },
          { id: "c", text: "Double the average amount (₹7,500)" },
          { id: "d", text: "Ignore all income and only track expenses" },
        ],
        correctOptionIndex: 1,
        explanation:
          "Using a conservative estimate helps ensure essential bills are covered even in slower months; any extra earnings can then go toward savings.",
      },
      {
        id: "bb-q3",
        prompt:
          "Which approach keeps expense tracking simple enough to maintain consistently?",
        options: [
          { id: "a", text: "Creating 40 separate sub-categories for every item" },
          {
            id: "b",
            text: "Waiting until the end of the year to guess what was spent",
          },
          {
            id: "c",
            text: "Using 4–5 broad categories and spending two minutes each evening noting totals",
          },
          { id: "d", text: "Tracking only online payments and ignoring cash" },
        ],
        correctOptionIndex: 2,
        explanation:
          "A lightweight routine with broad categories and both cash and digital entries is much easier to stick with over time.",
      },
      {
        id: "bb-q4",
        prompt:
          "What is the main benefit of a 10-minute weekly budget check-in?",
        options: [
          {
            id: "a",
            text: "It lets you spot overspending early and adjust before month-end",
          },
          { id: "b", text: "It guarantees your income will increase next week" },
          { id: "c", text: "It removes the need to pay utility bills" },
          { id: "d", text: "It replaces all household discussions about money" },
        ],
        correctOptionIndex: 0,
        explanation:
          "Weekly check-ins give you timely feedback so you can make small, manageable adjustments before a shortfall happens.",
      },
      {
        id: "bb-q5",
        prompt:
          "When reviewing your weekly record, you notice ₹600 went to unplanned snacks and impulse buys. What is a constructive next step?",
        options: [
          { id: "a", text: "Stop tracking expenses so you do not feel bad" },
          {
            id: "b",
            text: "Note the pattern without self-blame and set a realistic weekly cap for snacks",
          },
          { id: "c", text: "Skip paying rent to make up for the ₹600" },
          { id: "d", text: "Assume tracking does not work for your household" },
        ],
        correctOptionIndex: 1,
        explanation:
          "Expense tracking is a tool for awareness, not judgment. Setting a realistic cap helps balance enjoyment with your savings priorities.",
      },
    ],
  },

  "needs-vs-wants": {
    id: "needs-vs-wants",
    title: "Prioritizing Needs vs. Wants",
    introduction:
      "Every household balances essentials with things that bring comfort or joy. Learning to tell needs apart from wants helps you protect what matters most without feeling deprived.",
    sections: [
      {
        id: "nw-sec-1",
        heading: "1. What Counts as a Need",
        body: "Needs are expenses required for basic health, safety, shelter, and earning a livelihood—such as rent, basic groceries, cooking fuel, electricity, essential medicines, school fees, and work commute costs.",
        example:
          "Monthly ration items like rice, dal, atta, and ₹250 for bus fare to work are needs because daily life and income depend on them.",
      },
      {
        id: "nw-sec-2",
        heading: "2. What Counts as a Want",
        body: "Wants are optional upgrades or extras that improve comfort or convenience—like eating out frequently, upgrading a working phone, festival impulse shopping, or multiple streaming subscriptions. Wants are not 'bad'; they simply come after needs and savings.",
        example:
          "Ordering ₹450 restaurant biryani twice a week is a want when home-cooked meals are already available.",
      },
      {
        id: "nw-sec-3",
        heading: "3. Watch the Grey Area Between Needs and Wants",
        body: "Many purchases sit in the middle: the basic item is a need, while the premium version is a want. Separating the core need from the upgrade can free up ₹500–₹1,500 a month.",
        example:
          "A basic ₹199–₹299 mobile plan for calls and UPI is a need; adding an extra ₹500/month for high-speed entertainment data is a want.",
      },
      {
        id: "nw-sec-4",
        heading: "4. Use a 24-Hour Pause for Non-Essential Buys",
        body: "Online sales and festival discounts create urgency. Waiting 24 hours before buying a non-essential item over ₹500 gives you time to check whether it fits your weekly priorities.",
        example:
          "Seeing a ₹1,200 festive kurta on sale and waiting one day often helps you decide if you truly want it or prefer keeping that ₹1,200 toward your goal.",
      },
    ],
    questions: [
      {
        id: "nw-q1",
        prompt: "Which of the following is best classified as a household need?",
        options: [
          { id: "a", text: "Upgrading a working smartphone to a newer model" },
          {
            id: "b",
            text: "Monthly electricity bill and basic groceries",
          },
          { id: "c", text: "Multiple OTT streaming subscriptions" },
          { id: "d", text: "Weekend restaurant outings" },
        ],
        correctOptionIndex: 1,
        explanation:
          "Electricity and basic groceries support daily shelter, nutrition, and household functioning, making them core needs.",
      },
      {
        id: "nw-q2",
        prompt:
          "How should you view 'wants' in a healthy household budget?",
        options: [
          { id: "a", text: "As things you must never spend money on" },
          { id: "b", text: "As more urgent than rent and medicines" },
          {
            id: "c",
            text: "As optional expenses to plan for after needs and savings are covered",
          },
          { id: "d", text: "As expenses that do not need to be tracked" },
        ],
        correctOptionIndex: 2,
        explanation:
          "Wants are normal and enjoyable; prioritizing needs and savings first simply ensures optional spending does not crowd out essentials.",
      },
      {
        id: "nw-q3",
        prompt:
          "Which example best shows the difference between a core need and an optional upgrade?",
        options: [
          {
            id: "a",
            text: "A basic mobile recharge for calls/UPI (need) vs. an expensive entertainment data add-on (want)",
          },
          { id: "b", text: "Paying rent (want) vs. buying snacks (need)" },
          {
            id: "c",
            text: "Essential prescription medicine (want) vs. a new watch (need)",
          },
          {
            id: "d",
            text: "School books (want) vs. festival firecrackers (need)",
          },
        ],
        correctOptionIndex: 0,
        explanation:
          "Basic connectivity is often essential for work and payments, while higher-cost entertainment add-ons are optional upgrades.",
      },
      {
        id: "nw-q4",
        prompt:
          "What is the purpose of a 24-hour pause before making a non-essential purchase?",
        options: [
          { id: "a", text: "To make sure the item goes out of stock" },
          {
            id: "b",
            text: "To let impulse urgency fade so you can check if it fits your priorities",
          },
          { id: "c", text: "To avoid paying for groceries" },
          { id: "d", text: "To double the price of the item" },
        ],
        correctOptionIndex: 1,
        explanation:
          "A short cooling-off period reduces impulse buying and helps you align spending with what you value most.",
      },
      {
        id: "nw-q5",
        prompt:
          "If your family cuts ₹300/week from optional food delivery while keeping home meals, what happens over 4 weeks?",
        options: [
          { id: "a", text: "You free up ₹1,200 that can go toward savings or needs" },
          { id: "b", text: "You lose ₹1,200 in bank fees" },
          { id: "c", text: "Your monthly rent automatically increases" },
          { id: "d", text: "You can no longer track your expenses" },
        ],
        correctOptionIndex: 0,
        explanation:
          "Small weekly trims on optional spending—₹300 × 4 weeks = ₹1,200—can meaningfully boost your savings capacity.",
      },
    ],
  },

  "emergency-fund": {
    id: "emergency-fund",
    title: "Building a Small Emergency Cushion",
    introduction:
      "Unexpected expenses—a sudden clinic visit, a scooter repair, or a delayed payment—happen to everyone. Even a modest dedicated cushion can keep a temporary surprise from turning into high-cost debt.",
    sections: [
      {
        id: "ef-sec-1",
        heading: "1. Why Start With a Small, Achievable Cushion",
        body: "Financial rules often mention saving 3–6 months of expenses, which can feel out of reach at first. Starting with a first milestone of ₹2,000 to ₹5,000 is practical and already covers many common household surprises.",
        example:
          "A ₹3,000 cushion can cover an unexpected doctor consultation, basic medicines, or an urgent appliance repair without borrowing.",
      },
      {
        id: "ef-sec-2",
        heading: "2. Keep Emergency Money Separate From Daily Spending",
        body: "If your emergency reserve sits in the same wallet or UPI-linked balance you use for groceries, it is easy to spend it accidentally. Keeping it in a separate savings account or dedicated envelope protects it for true emergencies.",
        example:
          "Transferring ₹200 a week into a separate bank account without linking it to your daily-spend UPI app creates helpful friction.",
      },
      {
        id: "ef-sec-3",
        heading: "3. Define What Counts as a Real Emergency",
        body: "Deciding in advance what qualifies as an emergency prevents the fund from shrinking on routine or planned costs. True emergencies are unexpected, urgent, and necessary.",
        example:
          "A sudden fever or a broken water pump is an emergency; a festival sale or a planned birthday gift is a planned expense to save for separately.",
      },
      {
        id: "ef-sec-4",
        heading: "4. Rebuild Gently After You Use It",
        body: "Using your emergency fund for a real crisis means the cushion did its job. Once things settle, restart small contributions—even ₹50 or ₹100 at a time—to rebuild it gradually.",
        example:
          "After spending ₹1,500 on an urgent tyre replacement, adding ₹150 per week rebuilds that ₹1,500 in 10 weeks.",
      },
    ],
    questions: [
      {
        id: "ef-q1",
        prompt:
          "What is a realistic first milestone when starting an emergency fund from scratch?",
        options: [
          { id: "a", text: "Saving 5 years of income before starting" },
          {
            id: "b",
            text: "Building a small starter cushion like ₹2,000–₹5,000",
          },
          { id: "c", text: "Waiting until you receive a large bonus" },
          { id: "d", text: "Keeping zero cash reserve and relying on loans" },
        ],
        correctOptionIndex: 1,
        explanation:
          "A small starter cushion is achievable and immediately helps handle common unexpected expenses without borrowing.",
      },
      {
        id: "ef-q2",
        prompt:
          "Why is it helpful to keep emergency savings separate from your daily-spend UPI account?",
        options: [
          {
            id: "a",
            text: "To reduce the chance of accidentally spending it on routine items",
          },
          { id: "b", text: "Because UPI cannot be used for groceries" },
          { id: "c", text: "To make sure you never use the money even in a crisis" },
          { id: "d", text: "Because banks forbid keeping more than ₹500 in one account" },
        ],
        correctOptionIndex: 0,
        explanation:
          "Separating emergency funds from daily spending creates clear boundaries so the reserve is still there when an urgent need arises.",
      },
      {
        id: "ef-q3",
        prompt:
          "Which situation is a true emergency for using your emergency cushion?",
        options: [
          { id: "a", text: "A 30% discount on new headphones" },
          { id: "b", text: "An annual festival planned months in advance" },
          {
            id: "c",
            text: "An unexpected clinic visit and urgent medicines",
          },
          { id: "d", text: "Ordering dinner because you feel tired" },
        ],
        correctOptionIndex: 2,
        explanation:
          "True emergencies are unexpected, urgent, and necessary—such as sudden medical needs or essential repairs.",
      },
      {
        id: "ef-q4",
        prompt:
          "What should you do if you have to spend part of your emergency fund on an urgent repair?",
        options: [
          { id: "a", text: "Feel discouraged and stop saving altogether" },
          {
            id: "b",
            text: "Recognize it served its purpose and gradually rebuild it with small deposits",
          },
          { id: "c", text: "Take a high-interest loan to refill it immediately" },
          { id: "d", text: "Spend the rest of the fund on non-essentials" },
        ],
        correctOptionIndex: 1,
        explanation:
          "Using an emergency fund for a real crisis is success, not failure. Rebuilding slowly keeps your safety net intact over time.",
      },
      {
        id: "ef-q5",
        prompt:
          "Which quality matters most for where you store an emergency fund?",
        options: [
          { id: "a", text: "It is locked away for 10 years with heavy penalties" },
          {
            id: "b",
            text: "It is safe and reasonably quick to access when an urgent need happens",
          },
          { id: "c", text: "Its value swings wildly up and down each week" },
          { id: "d", text: "It requires borrowing from neighbors to withdraw" },
        ],
        correctOptionIndex: 1,
        explanation:
          "Emergency money needs to be safe and accessible on short notice so you can pay urgent bills without delay.",
      },
    ],
  },

  "consistent-micro-saving": {
    id: "consistent-micro-saving",
    title: "The Habit of Micro-Saving",
    introduction:
      "You do not need a large surplus to begin saving. Setting aside small amounts—₹20, ₹50, or ₹100—on a steady rhythm builds momentum and turns saving into a natural routine.",
    sections: [
      {
        id: "ms-sec-1",
        heading: "1. Frequency Matters More Than Size at the Start",
        body: "Waiting until you can save ₹2,000 at once often means never starting. Saving ₹50 three times a week builds the habit of paying yourself first, regardless of how small the amount looks.",
        example:
          "Setting aside ₹50 every Monday, Wednesday, and Friday adds up to ₹600 a month and over ₹7,200 in a year.",
      },
      {
        id: "ms-sec-2",
        heading: "2. Save Right When Income Arrives",
        body: "If you wait to save 'whatever is left' at the end of the month, daily expenses usually absorb it. Moving a small, comfortable amount right after receiving wages or salary protects your goal first.",
        example:
          "On payday, moving ₹300 into your savings goal before planning discretionary spends ensures your goal is funded first.",
      },
      {
        id: "ms-sec-3",
        heading: "3. Tie Savings to Specific, Meaningful Goals",
        body: "Saving feels easier when the money has a clear purpose—like school books, a kitchen appliance, or a family trip—rather than sitting as an abstract number.",
        example:
          "Naming a goal 'Children's School Uniforms – ₹2,400' makes skipping a ₹100 impulse spend feel like a direct step toward something concrete.",
      },
      {
        id: "ms-sec-4",
        heading: "4. Handle Missed Days Without Quitting",
        body: "Some weeks bring tight cash flow, and you might miss a planned deposit. Missing once does not erase your progress—simply resume with whatever small amount fits the next week.",
        example:
          "If an unexpected bill meant skipping this week's ₹100 deposit, saving ₹50 next week keeps the habit alive without stress.",
      },
    ],
    questions: [
      {
        id: "ms-q1",
        prompt:
          "Why does micro-saving (such as ₹30–₹100 at a time) work well for beginners?",
        options: [
          {
            id: "a",
            text: "It builds a steady habit without straining your daily budget",
          },
          { id: "b", text: "It guarantees you will become wealthy overnight" },
          { id: "c", text: "It eliminates the need to earn any income" },
          { id: "d", text: "It only works if you save at least ₹5,000 per day" },
        ],
        correctOptionIndex: 0,
        explanation:
          "Small, manageable deposits lower the barrier to starting and help turn saving into a repeatable routine.",
      },
      {
        id: "ms-q2",
        prompt:
          "When is usually the most reliable time to set aside your planned savings?",
        options: [
          { id: "a", text: "Only on the last day of the year" },
          {
            id: "b",
            text: "Soon after income arrives, before optional spending",
          },
          { id: "c", text: "Only after buying all non-essential wants" },
          { id: "d", text: "Only when you win a prize" },
        ],
        correctOptionIndex: 1,
        explanation:
          "Saving first when income arrives prevents everyday discretionary spending from using up what you intended to save.",
      },
      {
        id: "ms-q3",
        prompt:
          "If someone saves ₹50 twice a week, roughly how much will they have set aside after 12 weeks?",
        options: [
          { id: "a", text: "₹600" },
          { id: "b", text: "₹1,200" },
          { id: "c", text: "₹2,400" },
          { id: "d", text: "₹300" },
        ],
        correctOptionIndex: 1,
        explanation:
          "₹50 × 2 times per week = ₹100/week; over 12 weeks, that equals ₹1,200.",
      },
      {
        id: "ms-q4",
        prompt: "How does naming a specific savings goal help your habit?",
        options: [
          {
            id: "a",
            text: "It gives each deposit a clear purpose, making trade-offs easier",
          },
          { id: "b", text: "It doubles the interest rate paid by banks" },
          { id: "c", text: "It stops you from ever needing to budget" },
          { id: "d", text: "It allows you to withdraw money without earning it" },
        ],
        correctOptionIndex: 0,
        explanation:
          "Concrete goals remind you what you are working toward, which helps motivate consistent small deposits.",
      },
      {
        id: "ms-q5",
        prompt:
          "What is the best response if a tight week forces you to skip a planned ₹100 deposit?",
        options: [
          { id: "a", text: "Empty your savings goal and give up" },
          { id: "b", text: "Borrow ₹100 at high interest just to deposit it" },
          {
            id: "c",
            text: "Resume with a comfortable amount the next week without guilt",
          },
          { id: "d", text: "Stop tracking your goals permanently" },
        ],
        correctOptionIndex: 2,
        explanation:
          "Consistency over months matters more than perfection every single week. Resuming calmly keeps your progress moving forward.",
      },
    ],
  },

  "avoiding-debt-traps": {
    id: "avoiding-debt-traps",
    title: "Understanding Interest & Avoiding Debt Traps",
    introduction:
      "Borrowing can help in genuine emergencies, but unclear terms and high interest rates can quickly strain a household budget. Knowing how borrowing costs work protects your hard-earned money.",
    sections: [
      {
        id: "dt-sec-1",
        heading: "1. Understand the Total Cost of Borrowing, Not Just the EMI",
        body: "Lenders often highlight a 'small daily or monthly installment' while hiding high annual interest rates, processing fees, or late penalties. Always ask for the total amount you will repay from start to finish.",
        example:
          "Borrowing ₹10,000 and repaying ₹1,100 per month for 12 months means paying ₹13,200 in total—₹3,200 extra in borrowing cost.",
      },
      {
        id: "dt-sec-2",
        heading: "2. Beware of High-Cost Informal Loans & Instant Loan Apps",
        body: "Unregulated money lenders or unverified instant loan apps often charge steep monthly interest—sometimes 5% to 10% per month (60%–120%+ per year)—plus heavy penalties for a single missed day.",
        example:
          "A ₹5,000 loan at 10% per month costs ₹500 every month in interest alone; if you cannot repay the principal, you could pay ₹6,000 in interest over a year and still owe ₹5,000.",
      },
      {
        id: "dt-sec-3",
        heading: "3. Avoid Borrowing New Loans to Pay Old Loans",
        body: "Taking a fresh loan to cover an existing installment—known as loan stacking—usually increases total fees and interest, making repayment harder each month.",
        example:
          "Using an instant app loan to pay a credit bill adds a new fee and a shorter deadline, creating pressure the very next week.",
      },
      {
        id: "dt-sec-4",
        heading: "4. Practical Ways to Reduce Debt Pressure",
        body: "If you already have debt, list every balance with its interest rate and minimum due. Pay all minimums on time to avoid penalties, put any extra ₹200–₹500 toward the highest-interest debt first, and speak early with regulated lenders if you need restructured terms.",
        example:
          "Clearing a small ₹3,000 high-interest balance first frees up its monthly installment, which you can then add to your next priority.",
      },
    ],
    questions: [
      {
        id: "dt-q1",
        prompt:
          "Before taking any loan, what is the most important figure to check besides the monthly installment?",
        options: [
          {
            id: "a",
            text: "The total amount you will repay, including interest and all fees",
          },
          { id: "b", text: "The color of the loan brochure" },
          { id: "c", text: "Only the first week's payment" },
          { id: "d", text: "Whether the lender promises zero paperwork" },
        ],
        correctOptionIndex: 0,
        explanation:
          "Checking total repayment (principal + interest + fees) shows the true cost of the loan so you are not misled by a small installment.",
      },
      {
        id: "dt-q2",
        prompt:
          "If someone borrows ₹10,000 and repays ₹1,050 per month for 12 months (₹12,600 total), how much is the extra cost of borrowing?",
        options: [
          { id: "a", text: "₹1,050" },
          { id: "b", text: "₹2,600" },
          { id: "c", text: "₹12,600" },
          { id: "d", text: "₹0" },
        ],
        correctOptionIndex: 1,
        explanation:
          "Total repaid (₹12,600) minus the borrowed principal (₹10,000) equals ₹2,600 in borrowing cost.",
      },
      {
        id: "dt-q3",
        prompt:
          "Why can a 5% per month interest rate on an informal loan become a debt trap?",
        options: [
          {
            id: "a",
            text: "5% per month compounds or adds up to 60%+ per year, and unpaid interest grows the burden quickly",
          },
          { id: "b", text: "Because 5% per month means the loan is interest-free" },
          { id: "c", text: "Because the lender cancels the loan after 2 months" },
          { id: "d", text: "Because monthly rates are always lower than bank savings rates" },
        ],
        correctOptionIndex: 0,
        explanation:
          "Monthly rates look small on the surface, but 5% every month equals 60% simple interest a year—far higher than standard regulated loans.",
      },
      {
        id: "dt-q4",
        prompt: "What is a common warning sign of a debt trap?",
        options: [
          {
            id: "a",
            text: "Taking a new loan just to pay the installment on an existing loan",
          },
          { id: "b", text: "Comparing total repayment across two regulated banks" },
          { id: "c", text: "Building an emergency fund for unexpected bills" },
          { id: "d", text: "Paying off a loan earlier than scheduled without penalty" },
        ],
        correctOptionIndex: 0,
        explanation:
          "Borrowing new money to pay old debt adds extra fees and shortens deadlines, often escalating the total owed.",
      },
      {
        id: "dt-q5",
        prompt:
          "If a household is repaying multiple debts, what is a practical first step?",
        options: [
          { id: "a", text: "Ignore due dates until penalties pile up" },
          {
            id: "b",
            text: "List every debt, pay minimums on time, and direct extra payments to the highest-cost debt",
          },
          { id: "c", text: "Download several unverified instant loan apps" },
          { id: "d", text: "Stop tracking household expenses" },
        ],
        correctOptionIndex: 1,
        explanation:
          "Paying minimums on time avoids late fees while focusing any extra amount on the highest-cost debt reduces total interest paid.",
      },
    ],
  },
};

export function getLiteracyModuleById(
  moduleId: string
): LiteracyLesson | null {
  if (!Object.prototype.hasOwnProperty.call(LITERACY_MODULES, moduleId)) {
    return null;
  }

  return LITERACY_MODULES[moduleId as LiteracyModuleId];
}

export function getSafeLiteracyModuleById(
  moduleId: string
): SafeLiteracyLesson | null {
  const lesson = getLiteracyModuleById(moduleId);

  if (!lesson) {
    return null;
  }

  return {
    id: lesson.id,
    title: lesson.title,
    introduction: lesson.introduction,
    sections: lesson.sections,
    questions: lesson.questions.map(({ id, prompt, options }) => ({
      id,
      prompt,
      options,
    })),
  };
}
