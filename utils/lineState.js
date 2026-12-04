const {read,update}=require('./recruitmentData');
const OWNER_ID=require('../config/soulSociety').SECURITY.ownerUserId;
function isOff(){return read('lineState').off===true;}
function setOff(off){update('lineState',d=>{d.off=off;d.updatedAt=Date.now();d.by=OWNER_ID;});}
module.exports={OWNER_ID,isOff,setOff};
