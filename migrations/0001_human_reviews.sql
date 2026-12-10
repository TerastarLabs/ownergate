CREATE TABLE human_reviews (
    repo TEXT NOT NULL,
    pull_number INTEGER NOT NULL,
    version TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    sha TEXT NOT NULL,
    PRIMARY KEY (repo, pull_number, version)
);
