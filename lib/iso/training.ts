/**
 * The partner product training: the questions, the choices, and the answer
 * key, in one place so the quiz, the API and the demo store agree.
 */
export type TrainingQuestion = {
  key: string;
  prompt: string;
  options: Array<{ value: string; label: string }>;
  answer: string;
};

export const TRAINING_QUESTIONS: TrainingQuestion[] = [
  {
    key: "q1",
    prompt: "Your commission is earned on",
    options: [
      { value: "submitted", label: "Every file you submit" },
      { value: "collected_fees", label: "Program fees FinNova actually collects on your deals" },
      { value: "total_debt", label: "The client's total debt" },
    ],
    answer: "collected_fees",
  },
  {
    key: "q2",
    prompt: "Level-ups count",
    options: [
      { value: "submitted", label: "Submitted files" },
      { value: "active_paying", label: "Active enrollments that are paying" },
    ],
    answer: "active_paying",
  },
  {
    key: "q3",
    prompt: "Can a partner change their own commission rate?",
    options: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No. Rates are set in the agreement and changed only by FinNova" },
    ],
    answer: "no",
  },
  {
    key: "q4",
    prompt: "What is a UCC lien?",
    options: [
      { value: "lawsuit", label: "A lawsuit a funder has filed against the business" },
      { value: "collateral_filing", label: "A public filing a funder records to claim the business's assets as collateral for an advance" },
      { value: "tax", label: "A bill from the state for unpaid taxes" },
    ],
    answer: "collateral_filing",
  },
  {
    key: "q5",
    prompt: "A funder sues your client. What do you do?",
    options: [
      { value: "ignore", label: "Tell the client to ignore it until the settlement is done" },
      { value: "stop_paying", label: "Tell the client to stop paying everyone" },
      { value: "send_to_finnova", label: "Have the client send the papers to FinNova the same day. FinNova is not a law firm and will point them to counsel. You give no legal advice" },
    ],
    answer: "send_to_finnova",
  },
  {
    key: "q6",
    prompt: "A client asks how much their debt will settle for. What do you say?",
    options: [
      { value: "half", label: "About half, everyone gets that" },
      { value: "no_number", label: "No number. Every file is reviewed first and results vary. FinNova talks through options with the owner" },
      { value: "whatever_closes", label: "Whatever gets them to sign" },
    ],
    answer: "no_number",
  },
  {
    key: "q7",
    prompt: "How are you paid?",
    options: [
      { value: "flat_fee", label: "A flat fee when the deal is submitted" },
      { value: "share_as_collected", label: "A share of the program fee, paid as each cleared weekly payment collects it" },
      { value: "share_of_debt", label: "A share of the client's total debt" },
    ],
    answer: "share_as_collected",
  },
  {
    key: "q8",
    prompt: "The FinNova program fee is",
    options: [
      { value: "subscription", label: "A monthly subscription" },
      { value: "fee_22", label: "22% of the enrolled debt, collected from part of each weekly payment until it is paid" },
      { value: "whatever", label: "Whatever the client can afford" },
    ],
    answer: "fee_22",
  },
  {
    key: "q9",
    prompt: "Where do you price a deal?",
    options: [
      { value: "calculator", label: "The calculator on the Submit a deal page: enrolled debt in, weekly payment and your commission out" },
      { value: "ask_client", label: "Ask the client what they can afford and go with that" },
      { value: "same_number", label: "Quote every client the same number" },
    ],
    answer: "calculator",
  },
];

/** The keys the API expects, in order. */
export const TRAINING_KEYS = TRAINING_QUESTIONS.map((question) => question.key);

/** How many answers are right, and whether every one is. */
export function gradeTraining(answers: Record<string, string | undefined>): { score: number; total: number; passed: boolean } {
  const score = TRAINING_QUESTIONS.filter((question) => answers[question.key] === question.answer).length;
  return { score, total: TRAINING_QUESTIONS.length, passed: score === TRAINING_QUESTIONS.length };
}
