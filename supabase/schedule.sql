-- جدولة ملخص المهام اليومي (الساعة ٩ الصبح بتوقيت الرياض = ٦ الصبح UTC)
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('lafer-morning') where exists (select 1 from cron.job where jobname = 'lafer-morning');

select cron.schedule(
  'lafer-morning',
  '0 6 * * *',
  $$
  select net.http_post(
    url := 'https://beibnuuijhihfdowykye.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'ضعي-الرمز-السري-هنا'),
    body := '{}'::jsonb
  );
  $$
);
