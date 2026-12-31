CREATE TABLE counter_next (id integer PRIMARY KEY, count integer NOT NULL);
INSERT INTO counter_next (id, count) SELECT id, countInteger FROM counter;
DROP TABLE counter;
ALTER TABLE counter_next RENAME TO counter;
