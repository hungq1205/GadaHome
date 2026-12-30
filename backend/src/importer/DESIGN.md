# Importer

Job: load the already collected and labelled posts.
Takes: the labels, the collected posts and the map names (paths can be given on the command line).
Gives: counts of new, skipped, repeated, shown and held.
When it fails: that post is rolled back and the run stops. Running again skips what is in.
Rules it keeps: each post is stored as collected. Word-for-word reposts join the first listing and renew its date.
Stand-ins: the whole module, until the Scanner sends posts. It writes posts and calls Listing store for listings.
Not checked: joining on real reposts (the collected data has none).
