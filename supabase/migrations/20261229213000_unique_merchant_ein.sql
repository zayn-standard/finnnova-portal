-- One merchant file per EIN so a double-click cannot create two files.
-- If hosted data already contains duplicate EINs, resolve those rows before applying.

create unique index if not exists merchants_ein_normalized_unique
  on public.merchants (ein_normalized)
  where ein_normalized is not null and ein_normalized <> '';
