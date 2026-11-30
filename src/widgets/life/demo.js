const {validateProfile}=require('./model');

const referenceDate=Date.parse('2026-11-30T12:00:00Z');
function sample({age=24,horizon=90,philosophy='presence',message='Enjoy the little things',showMessage=true}={}){
  const birthDate=String(2026-age).padStart(4,'0')+'-11-30';
  const milestones=[
    {id:'school',title:'First School',date:'2008-06-19',icon:'book'},
    {id:'college',title:'Started College',date:'2021-08-12',icon:'star'},
    {id:'trip',title:'Our first trip',date:'2025-06-15',icon:'compass'},
    {id:'adventure',title:'Next Adventure',date:'2027-05-05',icon:'mountain'},
    {id:'goal',title:'Personal Goal',date:'2030-04-17',icon:'flag'},
  ];
  return {now:referenceDate,profile:validateProfile({id:'sample-life',birth:{date:birthDate,timezone:'Asia/Kolkata'},
    visualization:{horizonYears:horizon,philosophy,centuryConfirmed:true},
    personalMessage:message,showPersonalMessage:showMessage,
    milestones:milestones.filter(m=>m.date>=birthDate)},'Asia/Kolkata')};
}
module.exports={sample};
