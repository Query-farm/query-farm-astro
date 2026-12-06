-- Fixtures for openprompt examples.
CREATE TABLE IF NOT EXISTS reviews (id INTEGER, review VARCHAR);
INSERT INTO reviews VALUES (1, 'Great product, arrived early'), (2, 'Broke after a week');
CREATE TABLE IF NOT EXISTS articles (id INTEGER, body VARCHAR);
INSERT INTO articles VALUES (1, 'DuckDB is an in-process analytical database.');
CREATE TABLE IF NOT EXISTS tickets (id INTEGER, body VARCHAR);
INSERT INTO tickets VALUES (1, 'I was charged twice this month'), (2, 'The app crashes on login');
