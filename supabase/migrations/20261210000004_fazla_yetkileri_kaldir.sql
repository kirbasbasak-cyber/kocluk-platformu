-- Supabase varsayılan olarak TRUNCATE, REFERENCES ve TRIGGER yetkilerini de
-- verir. TRUNCATE satır kurallarını (RLS) atlayıp tabloyu boşaltabildiği için
-- bu yetkiler giriş yapan kullanıcıdan ve ziyaretçiden geri alınır.
revoke truncate, references, trigger on all tables in schema public from authenticated, anon;

-- Bundan sonra eklenecek tablolarda da bu yetkiler kendiliğinden verilmesin.
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated, anon;
