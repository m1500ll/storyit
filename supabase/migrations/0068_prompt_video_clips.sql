-- Each animated clip of a Creative Studio video is kept next to the finished video (library bucket), so the customer
-- can watch and download every scene on its own. Paths in the private `library` bucket, in scene order.
alter table public.prompt_videos add column if not exists clip_paths text[];
