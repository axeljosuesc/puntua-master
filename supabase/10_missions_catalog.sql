begin;
set local search_path=puntua_quiz_private,public;

create table puntua_quiz_private.mission_catalog (
  id integer primary key check(id between 1 and 29),
  kind text not null check(kind in ('daily','weekly','special')),
  title text not null, metric text not null check(metric in
    ('best','subject','clean','mode','correct','grade','quizzes','promotion','balance','streak','specialty','general')),
  goal integer not null check(goal>0), reward jsonb not null,
  component text, mode text, conditions jsonb not null default '{}',
  enabled boolean not null default true, version integer not null default 1 check(version>0),
  check (reward->>'type' in ('sucres','item','chest') and (reward->>'quantity')::integer>0)
);
insert into mission_catalog(id,kind,title,metric,goal,reward,component,mode,conditions,enabled) values
(1,'daily','Consigue 8 aciertos en una prueba','best',8,'{"type":"item","item":"fifty_fifty","quantity":8}',null,null,'{}',true),
(2,'daily','Consigue 6 aciertos en Matemáticas','subject',6,'{"type":"chest","item":"common","quantity":1}','math',null,'{}',true),
(3,'daily','Consigue 6 aciertos en Lengua y Literatura','subject',6,'{"type":"chest","item":"common","quantity":1}','language',null,'{}',true),
(4,'daily','Consigue 6 aciertos en Ciencias Naturales','subject',6,'{"type":"chest","item":"common","quantity":1}','science',null,'{}',true),
(5,'daily','Consigue 6 aciertos en Ciencias Sociales','subject',6,'{"type":"chest","item":"common","quantity":1}','social',null,'{}',true),
(6,'daily','Consigue 6 aciertos en Razonamiento Abstracto','subject',6,'{"type":"chest","item":"common","quantity":1}','abstract',null,'{}',false),
(7,'daily','Completa una prueba sin utilizar comodines','clean',1,'{"type":"sucres","item":null,"quantity":300}',null,null,'{}',true),
(8,'daily','Completa una prueba de Mi punto débil','mode',1,'{"type":"sucres","item":null,"quantity":150}',null,'weakness','{}',true),
(9,'daily','Completa una prueba de Especialidad','mode',1,'{"type":"sucres","item":null,"quantity":150}',null,'specialty','{}',true),
(10,'daily','Completa un Simulacro General','mode',1,'{"type":"sucres","item":null,"quantity":150}',null,'general','{}',true),
(11,'daily','Consigue 15 respuestas correctas durante el día','correct',15,'{"type":"chest","item":"special","quantity":1}',null,null,'{}',true),
(12,'daily','Saca 8/10 o más en una prueba','grade',1,'{"type":"chest","item":"special","quantity":1}',null,null,'{"grade":8}',true),
(13,'weekly','Completa 14 pruebas','quizzes',14,'{"type":"sucres","item":null,"quantity":1400}',null,null,'{}',true),
(14,'weekly','Consigue 30 aciertos en Matemáticas','subject',30,'{"type":"sucres","item":null,"quantity":2000}','math',null,'{}',true),
(15,'weekly','Consigue 30 aciertos en Lengua y Literatura','subject',30,'{"type":"sucres","item":null,"quantity":2000}','language',null,'{}',true),
(16,'weekly','Consigue 30 aciertos en Ciencias Naturales','subject',30,'{"type":"sucres","item":null,"quantity":2000}','science',null,'{}',true),
(17,'weekly','Consigue 30 aciertos en Ciencias Sociales','subject',30,'{"type":"sucres","item":null,"quantity":2000}','social',null,'{}',true),
(18,'weekly','Consigue 30 aciertos en Razonamiento Abstracto','subject',30,'{"type":"sucres","item":null,"quantity":2000}','abstract',null,'{}',false),
(19,'weekly','Completa 7 pruebas de Mi punto débil','mode',7,'{"type":"chest","item":"special","quantity":7}',null,'weakness','{}',true),
(20,'weekly','Completa 7 pruebas de Especialidad','mode',7,'{"type":"chest","item":"special","quantity":7}',null,'specialty','{}',true),
(21,'weekly','Completa 15 pruebas sin utilizar comodines','clean',15,'{"type":"item","item":"fifty_fifty","quantity":60}',null,null,'{}',true),
(22,'weekly','Completa 21 pruebas','quizzes',21,'{"type":"sucres","item":null,"quantity":5000}',null,null,'{}',true),
(23,'weekly','Sube un rango','promotion',1,'{"type":"chest","item":"superior","quantity":1}',null,null,'{}',true),
(24,'weekly','Saca 10/10 en 10 pruebas','grade',10,'{"type":"sucres","item":null,"quantity":10000}',null,null,'{"grade":10}',true),
(25,'special','Completa 100 pruebas','quizzes',100,'{"type":"chest","item":"legend","quantity":1}',null,null,'{}',true),
(26,'special','Consigue 30 aciertos en cada componente académico','balance',30,'{"type":"chest","item":"legend","quantity":1}',null,null,'{}',false),
(27,'special','Consigue una racha de 30 días','streak',30,'{"type":"chest","item":"legend","quantity":1}',null,null,'{}',true),
(28,'special','Haz que tu rango de especialidad sea el mejor de todos','specialty',1,'{"type":"chest","item":"legend","quantity":1}',null,null,'{}',true),
(29,'special','Asciende tu rango general','general',1,'{"type":"chest","item":"legend","quantity":1}',null,null,'{}',true);

create table puntua_quiz_private.mission_settings (
  singleton boolean primary key default true check(singleton),
  daily_count integer not null default 2 check(daily_count between 0 and 12),
  weekly_count integer not null default 2 check(weekly_count between 0 and 12)
);
insert into mission_settings(singleton) values(true);

create table puntua_quiz_private.mission_periods (
  user_id uuid references wallets on delete cascade,
  kind text check(kind in ('daily','weekly')), period date,
  capacity integer not null check(capacity>=0),
  primary key(user_id,kind,period)
);
create table puntua_quiz_private.user_missions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references wallets on delete cascade,
  mission_id integer not null references mission_catalog,
  kind text not null check(kind in ('daily','weekly','special')),
  period date not null,
  assigned_at timestamptz not null,
  expires_at timestamptz,
  definition jsonb not null,
  reference_ranks jsonb not null,
  target_component text,
  progress integer not null default 0 check(progress>=0),
  components jsonb not null default '{}',
  state text not null default 'active' check(state in ('active','completed','expired','blocked','suspended')),
  reason text,
  completed_at timestamptz,
  check ((kind='special' and expires_at is null and period='infinity'::date)
    or (kind<>'special' and expires_at is not null)),
  check ((state='completed')=(completed_at is not null)),
  unique(user_id,mission_id,period)
);
create unique index one_active_special on user_missions(user_id) where kind='special' and state='active';
create index user_missions_current on user_missions(user_id,kind,period,state);
create table puntua_quiz_private.mission_events (
  attempt_id uuid primary key references attempts on delete cascade,
  user_id uuid not null references wallets on delete cascade,
  completed_at timestamptz not null,
  facts jsonb not null
);
create table puntua_quiz_private.mission_event_progress (
  assignment_id uuid references user_missions on delete cascade,
  attempt_id uuid references mission_events on delete cascade,
  primary key(assignment_id,attempt_id)
);
create table puntua_quiz_private.mission_rewards (
  assignment_id uuid primary key references user_missions on delete cascade,
  transaction_id uuid not null unique default gen_random_uuid(),
  granted_at timestamptz not null,
  reward jsonb not null
);
create table puntua_quiz_private.user_streaks (
  user_id uuid primary key references wallets on delete cascade,
  current_days integer not null default 0 check(current_days>=0),
  best_days integer not null default 0 check(best_days>=current_days),
  last_study date,
  auto_protect boolean not null default false
);
create table puntua_quiz_private.study_days (
  user_id uuid references wallets on delete cascade,
  day date,
  attempt_id uuid references attempts on delete cascade,
  protected boolean not null default false,
  primary key(user_id,day),
  check(protected=(attempt_id is null))
);
create table puntua_quiz_private.chest_entitlements (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references mission_rewards on delete cascade,
  user_id uuid not null references wallets on delete cascade,
  ordinal integer not null check(ordinal>0),
  chest text not null check(chest in ('common','special','superior','legend')),
  rewards text[],
  check ((chest='legend' and rewards is null) or (chest<>'legend' and cardinality(rewards)=
    case chest when 'common' then 3 when 'special' then 5 when 'superior' then 7 end and rewards is not null)),
  unique(assignment_id,ordinal)
);
create index chest_entitlements_owner on chest_entitlements(user_id);
alter table chest_purchases add column entitlement_id uuid unique references chest_entitlements;
alter table chest_purchases drop constraint chest_purchases_price_check;
alter table chest_purchases add check ((entitlement_id is null and price in (150,250,500))
  or (entitlement_id is not null and price=0));

alter table puntua_quiz_private.mission_catalog enable row level security;
revoke all on puntua_quiz_private.mission_catalog from public,anon,authenticated;
alter table puntua_quiz_private.mission_settings enable row level security;
revoke all on puntua_quiz_private.mission_settings from public,anon,authenticated;
alter table puntua_quiz_private.mission_periods enable row level security;
revoke all on puntua_quiz_private.mission_periods from public,anon,authenticated;
alter table puntua_quiz_private.user_missions enable row level security;
revoke all on puntua_quiz_private.user_missions from public,anon,authenticated;
alter table puntua_quiz_private.mission_events enable row level security;
revoke all on puntua_quiz_private.mission_events from public,anon,authenticated;
alter table puntua_quiz_private.mission_event_progress enable row level security;
revoke all on puntua_quiz_private.mission_event_progress from public,anon,authenticated;
alter table puntua_quiz_private.mission_rewards enable row level security;
revoke all on puntua_quiz_private.mission_rewards from public,anon,authenticated;
alter table puntua_quiz_private.user_streaks enable row level security;
revoke all on puntua_quiz_private.user_streaks from public,anon,authenticated;
alter table puntua_quiz_private.study_days enable row level security;
revoke all on puntua_quiz_private.study_days from public,anon,authenticated;
alter table puntua_quiz_private.chest_entitlements enable row level security;
revoke all on puntua_quiz_private.chest_entitlements from public,anon,authenticated;
commit;
