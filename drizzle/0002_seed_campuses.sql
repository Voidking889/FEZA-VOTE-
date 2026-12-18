-- Seed the three permanent campus identities. Safe to re-run.
INSERT INTO campuses (slug, name)
VALUES
  ('feza-boys', 'Feza Boys'),
  ('feza-girls', 'Feza Girls'),
  ('feza-primary', 'Feza Primary')
ON CONFLICT (slug) DO NOTHING;
