import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
export function localDB(path=':memory:'){
 const db=new DatabaseSync(path)
 if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='village_history'").get())
  db.exec(readFileSync(new URL('drizzle/0000_village_history.sql',import.meta.url),'utf8'))
 if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='users'").get())
  db.exec(readFileSync(new URL('drizzle/0001_users.sql',import.meta.url),'utf8'))
 return {prepare(sql){
  const stmt=db.prepare(sql)
  return {bind(...args){return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)}),all:()=>({results:stmt.all(...args)})}}}
 },close:()=>db.close()}
}
