CREATE TABLE IF NOT EXISTS vehicles (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 fleet uuid NOT NULL,
 registration text NOT NULL,
 make text NOT NULL,
 model text NOT NULL,
 year int NOT NULL CHECK (year >= 1900),
 kind text NOT NULL CHECK (kind IN ('Car','Bike','EV','Van')),
 UNIQUE(fleet, registration)
);
CREATE TABLE IF NOT EXISTS bookings (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 vehicle int REFERENCES vehicles(id) ON DELETE SET NULL,
 service text NOT NULL,
 active boolean NOT NULL
);
