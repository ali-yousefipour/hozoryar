import {persianDate,requestDate} from './request-data.mjs';
export function currentPersianMonthRange(now=new Date()){
  const today=persianDate(now);
  const from=requestDate(today.slice(0,8)+'01');
  const to=requestDate(today);
  return {from,to,label:today.slice(0,7)};
}
export function formatWorkMinutes(minutes){
  if(minutes===null||minutes===undefined||!Number.isFinite(Number(minutes))||Number(minutes)<0)return '—';
  const n=Math.floor(Number(minutes));
  return Math.floor(n/60).toLocaleString('fa-IR')+' ساعت و '+(n%60).toLocaleString('fa-IR')+' دقیقه';
}
export const reportMetrics=[
  ['worked','مجموع حضور'],
  ['expected','موظفی'],
  ['in_shift','حضور در شیفت'],
  ['shortage','کسری کار'],
  ['total_overtime','اضافه‌کاری'],
  ['night','شب‌کاری'],
  ['friday_work','جمعه‌کاری'],
  ['holiday_work','تعطیل‌کاری'],
  ['leave','مرخصی با حقوق'],
  ['unpaid_leave','مرخصی بدون حقوق'],
  ['mission','مأموریت']
];
