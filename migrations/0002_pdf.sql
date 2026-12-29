-- The menu to print (PDF): the dishes whose photo the restaurateur leaves out. JSON array of their ids: all the others,
-- new dishes included, are printed with their photo.
ALTER TABLE sites ADD COLUMN pdf_without_photo TEXT NOT NULL DEFAULT '[]';
