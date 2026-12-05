const {test}=require('node:test'),assert=require('node:assert/strict');
const {attach}=require('./confirm.js');
class Control{
  constructor(){this.open=false;this.textContent='';this.events={};}
  addEventListener(name,handler){(this.events[name]??=[]).push(handler);}
  fire(name){for(const handler of this.events[name]||[])handler();}
  showModal(){this.open=true;}
  close(){this.open=false;this.fire('close');}
  focus(){this.focused=true;}
}
function fixture(){const nodes={dialog:new Control(),title:new Control(),message:new Control(),accept:new Control(),cancel:new Control()};return {...nodes,confirmation:attach(nodes)};}
test('confirmation executes once and only after accept; labels remain plain text',()=>{
  const f=fixture();let count=0;
  f.confirmation.show({title:'公开数字？',message:'<b>将公开全部数字</b>',confirmLabel:'确认揭晓',cancelLabel:'继续排序',onConfirm:()=>count++});
  assert.equal(count,0);assert.equal(f.dialog.open,true);assert.equal(f.cancel.focused,true);
  assert.equal(f.message.textContent,'<b>将公开全部数字</b>');assert.equal(f.accept.textContent,'确认揭晓');assert.equal(f.cancel.textContent,'继续排序');
  f.accept.fire('click');assert.equal(count,1);assert.equal(f.dialog.open,false);f.accept.fire('click');assert.equal(count,1);
});
test('cancel, escape, close and programmatic dismissal discard pending actions',()=>{
  for(const method of ['cancel-button','escape','close','dismiss']){
    const f=fixture();let count=0;f.confirmation.show({title:'test',message:'test',onConfirm:()=>count++});
    if(method==='cancel-button')f.cancel.fire('click');
    if(method==='escape'){f.dialog.fire('cancel');f.dialog.close();}
    if(method==='close')f.dialog.close();
    if(method==='dismiss')f.confirmation.dismiss();
    f.accept.fire('click');assert.equal(count,0,method);
  }
});
test('replacing a pending confirmation discards old callbacks and ignores a stale close event',()=>{
  const f=fixture();const calls=[];
  f.confirmation.show({title:'old',message:'old',onConfirm:()=>calls.push('old')});
  f.confirmation.show({title:'new',message:'new',onConfirm:()=>calls.push('new')});
  f.dialog.fire('close');f.accept.fire('click');assert.deepEqual(calls,['new']);
  assert.throws(()=>f.confirmation.show({title:'invalid'}));
});
