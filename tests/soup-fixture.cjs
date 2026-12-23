// 仅供自动化验证，不随客户端分发。
function fixture(n) {
  return {
    title:'校对稿'+n, tag:'校对', difficulty:'进阶',
    surface:'抽屉里有一封未拆的信。\n\n请核对信封、邮戳和收件记录。', truth:'测试结论 '+n,
    cast:'甲负责登记，乙负责核对。',timeline:'09:00　登记\n09:20　核对',
    chapters:Array.from({length:4},(_,i)=>({
      title:'材料 '+(i+1),page:'第 '+(i+1)+' 份公开记录。\n\n本幕之问　信封上的邮戳能证明是谁投递的吗？',
      guide:'依据是登记表上的签名。问「信封被拆开了吗」答否。「需要核对邮戳吗」答是。「纸张颜色重要吗」答无关。\n\n追问　谁能证明信件到达的时间？'
    })),
    clues:Array.from({length:16},(_,i)=>({keys:['邮戳','记录'],act:1+Math.floor(i/4),point:'核对第 '+(i+1)+' 项证据',text:'请查看第 '+(i+1)+' 条登记记录。'}))
  };
}
function seed(table) {
  table.save(true,null,'import',{pack:[1,2,3,4].map(fixture)});
}
module.exports = {fixture,seed};
