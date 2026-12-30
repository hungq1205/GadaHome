# Listing store

Job: the only code that writes listings.
Takes: one home read from a post, its map point, a status and the post date.
Gives: the final record of each listing. Its number is made from source, post id and the home's position in the post.
When it fails: the database refuses the row and the whole post is rolled back.
Rules it keeps: an empty value means "the post did not say". A hidden price like "5x" is kept as written and the price stays empty. Phone numbers are stored apart from the address and are removed from the address text.
Stand-ins: none.
Not built: hand edits and status changes (they come with Review).
Not checked: whether the fields match what each post says.
