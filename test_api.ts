import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: 'apps/web/.env.development' });
const supabase = createClient(process.env.VITE_SUPABASE_URL!, process.env.VITE_SUPABASE_ANON_KEY!);

async function run() {
  const { data, error } = await supabase.from('grammar_questions').insert({
    grammar_topic_id: 1,
    question_type: 'mcq',
    question_text: 'test',
    order_number: 1,
    points_full: 10
  }).select('*');
  console.log('Result:', data, error);
}
run();
