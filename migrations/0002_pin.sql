-- Optional map link the customer shares so we can find the property.
ALTER TABLE quotes ADD COLUMN pin TEXT NOT NULL DEFAULT '';
