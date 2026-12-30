# Publish rule

Job: decide whether a new listing is shown or held for review.
Takes: whether it has a pin, its phone numbers, the poster link and the post link.
Gives: `published` or `review`.
Rules it keeps: shown only with a pin and at least one way to reach someone.
Stand-ins: the whole rule. Scam, spam and age rules come with Intake checks and Expiry.
