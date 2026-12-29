use borealis_content::{ContentFile,ContentStoreBuilder,PackManifest,ParsedPack,Ruleset};
use borealis_engine::{Engine,commands,state::{AbilityMethod,CharacterState,Choice,SlotKey}};
use serde_json::{Value,json};
use std::cell::{RefCell,OnceCell};
thread_local! {
 static INPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
 static OUTPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
 static PANIC: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
 static ENGINE: OnceCell<Engine> = const { OnceCell::new() };
}
fn engine()->Engine {
 let packs: Vec<(PackManifest,Vec<(String,ContentFile)>)> = serde_json::from_str(include_str!("../packs.json")).expect("packs");
 let mut builder=ContentStoreBuilder::new();
 for (manifest,files) in packs { builder=builder.add_parsed_pack(ParsedPack::from_parts(manifest,files)); }
 Engine::new(&builder.build())
}
fn pick(e:&Engine,s:&CharacterState,name:&str,id:&str)->Result<CharacterState,String>{
 let snap=e.derive(s);
 let slot=snap.slots.iter().find(|slot|slot.name==name && slot.options.iter().any(|o|o.id==id))
 .ok_or_else(||format!("Not offered: {name} / {id}"))?;
 Ok(commands::select(e,s,&slot.key,Choice::Element(id.into())).map_err(|e|e.to_string())?.state)
}
fn dispatch(e:&Engine,v:Value)->Result<Value,String>{
 let op=v["op"].as_str().unwrap_or("build");
 let state = if op=="build" {
  let abilities:[i32;6]=serde_json::from_value(v["abilities"].clone()).map_err(|e|e.to_string())?;
  if abilities.iter().any(|a| !(1..=20).contains(a)){return Err("Ability out of range 1–20".into())}
  let classes:Vec<String>=serde_json::from_value(v["levels"].clone()).map_err(|e|e.to_string())?;
  if classes.is_empty()||classes.len()>20{return Err("Level out of range 1–20".into())}
  let mut s=commands::new_character(e,Ruleset::Dnd2024);
  s.abilities.method=AbilityMethod::Manual;s.abilities.base=abilities;
  s=pick(e,&s,"Class",&format!("ID_2024_CLASS_{}",classes[0].to_uppercase()))?;
  let mut starts=std::collections::HashMap::new();
  for c in classes.iter().skip(1){
    if c==&classes[0] {s=commands::level_up_main(e,&s,None).map_err(|e|e.to_string())?.state;}
    else if let Some(start)=starts.get(c){s=commands::level_up_multiclass(e,&s,*start,None).map_err(|e|e.to_string())?.state;}
    else {s=commands::level_up_new_multiclass(e,&s,None).map_err(|e|e.to_string())?.state;let n=s.level();s=pick(e,&s,&format!("Multiclass (Level {n})"),&format!("ID_2024_MULTICLASS_{}",c.to_uppercase()))?; starts.insert(c.clone(),n);}
  }
  s
 } else {
  let s:CharacterState=serde_json::from_value(v["state"].clone()).map_err(|e|e.to_string())?;
  if s.level()==0||s.level()>20{return Err("Invalid state level".into())}
  if op=="select" {
   let key:SlotKey=serde_json::from_value(v["key"].clone()).map_err(|e|e.to_string())?;
   let choice:Choice=serde_json::from_value(v["choice"].clone()).map_err(|e|e.to_string())?;
   commands::select(e,&s,&key,choice).map_err(|e|e.to_string())?.state
  } else if op=="level" {
   let name=v["class"].as_str().ok_or("Missing class")?;
   let snapshot=e.derive(&s);
   if let Some(c)=snapshot.classes.iter().find(|c|c.class.as_ref().map(|c|c.name.as_str())==Some(name)){
    match c.slot {borealis_engine::state::ClassSlot::Main=>commands::level_up_main(e,&s,None),borealis_engine::state::ClassSlot::Multi{starting_level}=>commands::level_up_multiclass(e,&s,starting_level,None)}.map_err(|e|e.to_string())?.state
   } else {
    let next=commands::level_up_new_multiclass(e,&s,None).map_err(|e|e.to_string())?.state;
    let n=next.level();pick(e,&next,&format!("Multiclass (Level {n})"),&format!("ID_2024_MULTICLASS_{}",name.to_uppercase()))?
   }
  } else if op=="derive" {s} else {return Err("Unknown op".into())}
 };
 let snapshot=e.derive(&state);
 Ok(json!({"state":state,"snapshot":snapshot}))
}
#[no_mangle] pub extern "C" fn allocate(n:usize)->*mut u8 { INPUT.with(|b|{let mut b=b.borrow_mut();b.resize(n,0);b.as_mut_ptr()}) }
#[no_mangle] pub extern "C" fn run()->usize {
 std::panic::set_hook(Box::new(|p|{PANIC.with(|b|*b.borrow_mut()=p.to_string().into_bytes());}));
 let result=INPUT.with(|b|serde_json::from_slice::<Value>(&b.borrow()).map_err(|e|e.to_string()))
  .and_then(|v|ENGINE.with(|e|dispatch(e.get_or_init(engine),v)));
 let value=match result {Ok(v)=>json!({"ok":true,"result":v}),Err(e)=>json!({"ok":false,"error":e})};
 OUTPUT.with(|b|{let mut b=b.borrow_mut();*b=serde_json::to_vec(&value).unwrap();b.len()})
}
#[no_mangle] pub extern "C" fn output_ptr()->*const u8 {OUTPUT.with(|b|b.borrow().as_ptr())}

#[no_mangle] pub extern "C" fn panic_len()->usize {PANIC.with(|b|b.borrow().len())}
#[no_mangle] pub extern "C" fn panic_ptr()->*const u8 {PANIC.with(|b|b.borrow().as_ptr())}
