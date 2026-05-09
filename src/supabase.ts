import { createClient } from '@supabase/supabase-js';

const supabaseUrl = "https://fadxyvbcbkoxqrjthkit.supabase.co";
const supabaseKey = "sb_publishable_vn47KR0otqcZsFYl29iB1g_Jmj0FAar";

export const supabase = createClient(supabaseUrl, supabaseKey);
