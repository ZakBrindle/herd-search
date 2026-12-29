/** Keep the ids in step with REPORT_REASONS in api/_lib/safety.js */
export const REPORT_REASONS: Record<string, string> = {
    harassment: 'Bullying or harassment',
    hate: 'Hate speech',
    sexual: 'Sexual content or behaviour',
    violence: 'Threats or violence',
    spam: 'Spam or a scam',
    impersonation: 'Pretending to be someone else',
    other: 'Something else',
};
