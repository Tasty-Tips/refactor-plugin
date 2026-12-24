// Generated from schemas/review.schema.json by scripts/dev/generate-validators.mjs. Do not edit.
"use strict";
export const validate = validate36;
export default validate36;
const schema140 = {"$schema":"https://json-schema.org/draft/2020-12/schema","$id":"review.schema.json","title":"Review of one assignment's findings","description":"An independent reviewer's decision on every finding of one assignment. Written by that reviewer only.","type":"object","additionalProperties":false,"required":["schemaVersion","auditId","assignmentId","decisions"],"properties":{"schemaVersion":{"const":1},"auditId":{"$ref":"#/$defs/id"},"assignmentId":{"$ref":"#/$defs/id"},"decisions":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["findingId","decision","rationale","evidence","confidence"],"properties":{"findingId":{"$ref":"#/$defs/id"},"decision":{"enum":["accept","reject","merge"]},"mergeInto":{"description":"For merge: the accepted finding of this assignment that this one restates.","$ref":"#/$defs/id"},"rejectionReason":{"description":"For reject, why: contradicted-by-code (the code shows the claim is false), intended (a documented or deliberate design), unsupported (the evidence does not establish the claim), no-benefit (true, but changing it would improve nothing), out-of-scope (not a matter for a refactoring audit). The rationale says what was found.","enum":["contradicted-by-code","intended","unsupported","no-benefit","out-of-scope"]},"rationale":{"type":"string","minLength":1},"evidence":{"description":"What the reviewer checked for itself.","type":"array","minItems":1,"items":{"$ref":"#/$defs/evidence"}},"confidence":{"enum":["low","medium","high"]},"reportOnlySeverity":{"description":"For accept, when the finding is a bug, a security or a performance problem: how severe it is. The finding is then report-only, whatever its author called it, and cannot be planned. On a finding that is report-only already it replaces the author's severity.","enum":["low","medium","high","critical"]}},"allOf":[{"if":{"type":"object","required":["decision"],"properties":{"decision":{"const":"reject"}}},"then":{"type":"object","required":["rejectionReason"],"properties":{"rejectionReason":{}}},"else":{"type":"object","properties":{"rejectionReason":false}}},{"if":{"type":"object","required":["decision"],"properties":{"decision":{"const":"merge"}}},"then":{"type":"object","required":["mergeInto"],"properties":{"mergeInto":{}}},"else":{"type":"object","properties":{"mergeInto":false}}},{"if":{"type":"object","required":["decision"],"properties":{"decision":{"const":"accept"}}},"else":{"type":"object","properties":{"reportOnlySeverity":false}}}]}}},"$defs":{"id":{"description":"An identifier: letters, digits, dot, dash, underscore; starts with a letter or digit.","type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9._-]*$","maxLength":80},"repositoryPath":{"description":"A path relative to the repository root: forward slashes, no leading slash, tilde or drive letter, no '..' segment, no control characters.","type":"string","minLength":1,"pattern":"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},"evidence":{"type":"object","additionalProperties":false,"required":["path","note"],"properties":{"path":{"$ref":"#/$defs/repositoryPath"},"lines":{"description":"Line or line range, such as 12 or 12-30.","type":"string","pattern":"^[0-9]+(?:-[0-9]+)?$"},"symbol":{"type":"string","minLength":1},"note":{"type":"string","minLength":1}}}}};
const schema141 = {"description":"An identifier: letters, digits, dot, dash, underscore; starts with a letter or digit.","type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9._-]*$","maxLength":80};
import func2 from "./runtime/ucs2length.mjs";
const pattern4 = new RegExp("^[A-Za-z0-9][A-Za-z0-9._-]*$", "u");
const schema145 = {"type":"object","additionalProperties":false,"required":["path","note"],"properties":{"path":{"$ref":"#/$defs/repositoryPath"},"lines":{"description":"Line or line range, such as 12 or 12-30.","type":"string","pattern":"^[0-9]+(?:-[0-9]+)?$"},"symbol":{"type":"string","minLength":1},"note":{"type":"string","minLength":1}}};
const schema146 = {"description":"A path relative to the repository root: forward slashes, no leading slash, tilde or drive letter, no '..' segment, no control characters.","type":"string","minLength":1,"pattern":"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"};
const pattern15 = new RegExp("^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$", "u");
const pattern58 = new RegExp("^[0-9]+(?:-[0-9]+)?$", "u");

function validate37(data, {instancePath="", parentData, parentDataProperty, rootData=data, dynamicAnchors={}}={}){
let vErrors = null;
let errors = 0;
const evaluated0 = validate37.evaluated;
if(evaluated0.dynamicProps){
evaluated0.props = undefined;
}
if(evaluated0.dynamicItems){
evaluated0.items = undefined;
}
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.path === undefined){
const err0 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "path"},message:"must have required property '"+"path"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
if(data.note === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "note"},message:"must have required property '"+"note"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
for(const key0 in data){
if(!((((key0 === "path") || (key0 === "lines")) || (key0 === "symbol")) || (key0 === "note"))){
const err2 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
}
if(data.path !== undefined){
let data0 = data.path;
if(typeof data0 === "string"){
if(func2(data0) < 1){
const err3 = {instancePath:instancePath+"/path",schemaPath:"#/$defs/repositoryPath/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
if(!pattern15.test(data0)){
const err4 = {instancePath:instancePath+"/path",schemaPath:"#/$defs/repositoryPath/pattern",keyword:"pattern",params:{pattern: "^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},message:"must match pattern \""+"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"+"\""};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
else {
const err5 = {instancePath:instancePath+"/path",schemaPath:"#/$defs/repositoryPath/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
}
if(data.lines !== undefined){
let data1 = data.lines;
if(typeof data1 === "string"){
if(!pattern58.test(data1)){
const err6 = {instancePath:instancePath+"/lines",schemaPath:"#/properties/lines/pattern",keyword:"pattern",params:{pattern: "^[0-9]+(?:-[0-9]+)?$"},message:"must match pattern \""+"^[0-9]+(?:-[0-9]+)?$"+"\""};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
}
else {
const err7 = {instancePath:instancePath+"/lines",schemaPath:"#/properties/lines/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
if(data.symbol !== undefined){
let data2 = data.symbol;
if(typeof data2 === "string"){
if(func2(data2) < 1){
const err8 = {instancePath:instancePath+"/symbol",schemaPath:"#/properties/symbol/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
else {
const err9 = {instancePath:instancePath+"/symbol",schemaPath:"#/properties/symbol/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
if(data.note !== undefined){
let data3 = data.note;
if(typeof data3 === "string"){
if(func2(data3) < 1){
const err10 = {instancePath:instancePath+"/note",schemaPath:"#/properties/note/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
else {
const err11 = {instancePath:instancePath+"/note",schemaPath:"#/properties/note/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
}
else {
const err12 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
validate37.errors = vErrors;
return errors === 0;
}
validate37.evaluated = {"props":true,"dynamicProps":false,"dynamicItems":false};


function validate36(data, {instancePath="", parentData, parentDataProperty, rootData=data, dynamicAnchors={}}={}){
/*# sourceURL="review.schema.json" */;
let vErrors = null;
let errors = 0;
const evaluated0 = validate36.evaluated;
if(evaluated0.dynamicProps){
evaluated0.props = undefined;
}
if(evaluated0.dynamicItems){
evaluated0.items = undefined;
}
if(data && typeof data == "object" && !Array.isArray(data)){
if(data.schemaVersion === undefined){
const err0 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "schemaVersion"},message:"must have required property '"+"schemaVersion"+"'"};
if(vErrors === null){
vErrors = [err0];
}
else {
vErrors.push(err0);
}
errors++;
}
if(data.auditId === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "auditId"},message:"must have required property '"+"auditId"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.assignmentId === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "assignmentId"},message:"must have required property '"+"assignmentId"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
if(data.decisions === undefined){
const err3 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "decisions"},message:"must have required property '"+"decisions"+"'"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
for(const key0 in data){
if(!((((key0 === "schemaVersion") || (key0 === "auditId")) || (key0 === "assignmentId")) || (key0 === "decisions"))){
const err4 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
if(data.schemaVersion !== undefined){
if(1 !== data.schemaVersion){
const err5 = {instancePath:instancePath+"/schemaVersion",schemaPath:"#/properties/schemaVersion/const",keyword:"const",params:{allowedValue: 1},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
}
if(data.auditId !== undefined){
let data1 = data.auditId;
if(typeof data1 === "string"){
if(func2(data1) > 80){
const err6 = {instancePath:instancePath+"/auditId",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
if(!pattern4.test(data1)){
const err7 = {instancePath:instancePath+"/auditId",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
else {
const err8 = {instancePath:instancePath+"/auditId",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
if(data.assignmentId !== undefined){
let data2 = data.assignmentId;
if(typeof data2 === "string"){
if(func2(data2) > 80){
const err9 = {instancePath:instancePath+"/assignmentId",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
if(!pattern4.test(data2)){
const err10 = {instancePath:instancePath+"/assignmentId",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
else {
const err11 = {instancePath:instancePath+"/assignmentId",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
if(data.decisions !== undefined){
let data3 = data.decisions;
if(Array.isArray(data3)){
const len0 = data3.length;
for(let i0=0; i0<len0; i0++){
let data4 = data3[i0];
const _errs14 = errors;
let valid6 = true;
const _errs15 = errors;
if(errors === _errs15){
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
let missing0;
if((data4.decision === undefined) && (missing0 = "decision")){
const err12 = {};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
else {
if(data4.decision !== undefined){
if("reject" !== data4.decision){
const err13 = {};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
}
}
else {
const err14 = {};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
var _valid0 = _errs15 === errors;
errors = _errs14;
if(vErrors !== null){
if(_errs14){
vErrors.length = _errs14;
}
else {
vErrors = null;
}
}
let ifClause0;
if(_valid0){
const _errs18 = errors;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.rejectionReason === undefined){
const err15 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/allOf/0/then/required",keyword:"required",params:{missingProperty: "rejectionReason"},message:"must have required property '"+"rejectionReason"+"'"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
else {
const err16 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/allOf/0/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
var _valid0 = _errs18 === errors;
valid6 = _valid0;
if(valid6){
var props0 = {};
props0.rejectionReason = true;
props0.decision = true;
}
ifClause0 = "then";
}
else {
const _errs20 = errors;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.rejectionReason !== undefined){
const err17 = {instancePath:instancePath+"/decisions/" + i0+"/rejectionReason",schemaPath:"#/properties/decisions/items/allOf/0/else/properties/rejectionReason/false schema",keyword:"false schema",params:{},message:"boolean schema is false"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
else {
const err18 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/allOf/0/else/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
var _valid0 = _errs20 === errors;
valid6 = _valid0;
if(valid6){
if(props0 !== true){
props0 = props0 || {};
props0.rejectionReason = true;
}
}
ifClause0 = "else";
}
if(!valid6){
const err19 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/allOf/0/if",keyword:"if",params:{failingKeyword: ifClause0},message:"must match \""+ifClause0+"\" schema"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
const _errs23 = errors;
let valid9 = true;
const _errs24 = errors;
if(errors === _errs24){
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
let missing1;
if((data4.decision === undefined) && (missing1 = "decision")){
const err20 = {};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
else {
if(data4.decision !== undefined){
if("merge" !== data4.decision){
const err21 = {};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
}
}
else {
const err22 = {};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
var _valid1 = _errs24 === errors;
errors = _errs23;
if(vErrors !== null){
if(_errs23){
vErrors.length = _errs23;
}
else {
vErrors = null;
}
}
let ifClause1;
if(_valid1){
const _errs27 = errors;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.mergeInto === undefined){
const err23 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/allOf/1/then/required",keyword:"required",params:{missingProperty: "mergeInto"},message:"must have required property '"+"mergeInto"+"'"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
else {
const err24 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/allOf/1/then/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
var _valid1 = _errs27 === errors;
valid9 = _valid1;
if(valid9){
var props1 = {};
props1.mergeInto = true;
props1.decision = true;
}
ifClause1 = "then";
}
else {
const _errs29 = errors;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.mergeInto !== undefined){
const err25 = {instancePath:instancePath+"/decisions/" + i0+"/mergeInto",schemaPath:"#/properties/decisions/items/allOf/1/else/properties/mergeInto/false schema",keyword:"false schema",params:{},message:"boolean schema is false"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
else {
const err26 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/allOf/1/else/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
var _valid1 = _errs29 === errors;
valid9 = _valid1;
if(valid9){
if(props1 !== true){
props1 = props1 || {};
props1.mergeInto = true;
}
}
ifClause1 = "else";
}
if(!valid9){
const err27 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/allOf/1/if",keyword:"if",params:{failingKeyword: ifClause1},message:"must match \""+ifClause1+"\" schema"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
if(props0 !== true && props1 !== undefined){
if(props1 === true){
props0 = true;
}
else {
props0 = props0 || {};
Object.assign(props0, props1);
}
}
const _errs32 = errors;
let valid12 = true;
const _errs33 = errors;
if(errors === _errs33){
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
let missing2;
if((data4.decision === undefined) && (missing2 = "decision")){
const err28 = {};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
else {
if(data4.decision !== undefined){
if("accept" !== data4.decision){
const err29 = {};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
}
}
}
else {
const err30 = {};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
var _valid2 = _errs33 === errors;
errors = _errs32;
if(vErrors !== null){
if(_errs32){
vErrors.length = _errs32;
}
else {
vErrors = null;
}
}
if(!_valid2){
const _errs36 = errors;
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.reportOnlySeverity !== undefined){
const err31 = {instancePath:instancePath+"/decisions/" + i0+"/reportOnlySeverity",schemaPath:"#/properties/decisions/items/allOf/2/else/properties/reportOnlySeverity/false schema",keyword:"false schema",params:{},message:"boolean schema is false"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
}
else {
const err32 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/allOf/2/else/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
var _valid2 = _errs36 === errors;
valid12 = _valid2;
if(valid12){
var props2 = {};
props2.reportOnlySeverity = true;
props2.decision = true;
}
}
if(!valid12){
const err33 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/allOf/2/if",keyword:"if",params:{failingKeyword: "else"},message:"must match \"else\" schema"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
if(props0 !== true && props2 !== undefined){
if(props2 === true){
props0 = true;
}
else {
props0 = props0 || {};
Object.assign(props0, props2);
}
}
if(data4 && typeof data4 == "object" && !Array.isArray(data4)){
if(data4.findingId === undefined){
const err34 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/required",keyword:"required",params:{missingProperty: "findingId"},message:"must have required property '"+"findingId"+"'"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
if(data4.decision === undefined){
const err35 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/required",keyword:"required",params:{missingProperty: "decision"},message:"must have required property '"+"decision"+"'"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
if(data4.rationale === undefined){
const err36 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/required",keyword:"required",params:{missingProperty: "rationale"},message:"must have required property '"+"rationale"+"'"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
if(data4.evidence === undefined){
const err37 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/required",keyword:"required",params:{missingProperty: "evidence"},message:"must have required property '"+"evidence"+"'"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
if(data4.confidence === undefined){
const err38 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/required",keyword:"required",params:{missingProperty: "confidence"},message:"must have required property '"+"confidence"+"'"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
for(const key1 in data4){
if(!((((((((key1 === "findingId") || (key1 === "decision")) || (key1 === "mergeInto")) || (key1 === "rejectionReason")) || (key1 === "rationale")) || (key1 === "evidence")) || (key1 === "confidence")) || (key1 === "reportOnlySeverity"))){
const err39 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
}
if(data4.findingId !== undefined){
let data11 = data4.findingId;
if(typeof data11 === "string"){
if(func2(data11) > 80){
const err40 = {instancePath:instancePath+"/decisions/" + i0+"/findingId",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
if(!pattern4.test(data11)){
const err41 = {instancePath:instancePath+"/decisions/" + i0+"/findingId",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
else {
const err42 = {instancePath:instancePath+"/decisions/" + i0+"/findingId",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
if(data4.decision !== undefined){
let data12 = data4.decision;
if(!(((data12 === "accept") || (data12 === "reject")) || (data12 === "merge"))){
const err43 = {instancePath:instancePath+"/decisions/" + i0+"/decision",schemaPath:"#/properties/decisions/items/properties/decision/enum",keyword:"enum",params:{allowedValues: schema140.properties.decisions.items.properties.decision.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
if(data4.mergeInto !== undefined){
let data13 = data4.mergeInto;
if(typeof data13 === "string"){
if(func2(data13) > 80){
const err44 = {instancePath:instancePath+"/decisions/" + i0+"/mergeInto",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
if(!pattern4.test(data13)){
const err45 = {instancePath:instancePath+"/decisions/" + i0+"/mergeInto",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
}
else {
const err46 = {instancePath:instancePath+"/decisions/" + i0+"/mergeInto",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
if(data4.rejectionReason !== undefined){
let data14 = data4.rejectionReason;
if(!(((((data14 === "contradicted-by-code") || (data14 === "intended")) || (data14 === "unsupported")) || (data14 === "no-benefit")) || (data14 === "out-of-scope"))){
const err47 = {instancePath:instancePath+"/decisions/" + i0+"/rejectionReason",schemaPath:"#/properties/decisions/items/properties/rejectionReason/enum",keyword:"enum",params:{allowedValues: schema140.properties.decisions.items.properties.rejectionReason.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
}
if(data4.rationale !== undefined){
let data15 = data4.rationale;
if(typeof data15 === "string"){
if(func2(data15) < 1){
const err48 = {instancePath:instancePath+"/decisions/" + i0+"/rationale",schemaPath:"#/properties/decisions/items/properties/rationale/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
}
else {
const err49 = {instancePath:instancePath+"/decisions/" + i0+"/rationale",schemaPath:"#/properties/decisions/items/properties/rationale/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
}
if(data4.evidence !== undefined){
let data16 = data4.evidence;
if(Array.isArray(data16)){
if(data16.length < 1){
const err50 = {instancePath:instancePath+"/decisions/" + i0+"/evidence",schemaPath:"#/properties/decisions/items/properties/evidence/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
const len1 = data16.length;
for(let i1=0; i1<len1; i1++){
if(!(validate37(data16[i1], {instancePath:instancePath+"/decisions/" + i0+"/evidence/" + i1,parentData:data16,parentDataProperty:i1,rootData,dynamicAnchors}))){
vErrors = vErrors === null ? validate37.errors : vErrors.concat(validate37.errors);
errors = vErrors.length;
}
}
}
else {
const err51 = {instancePath:instancePath+"/decisions/" + i0+"/evidence",schemaPath:"#/properties/decisions/items/properties/evidence/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
}
if(data4.confidence !== undefined){
let data18 = data4.confidence;
if(!(((data18 === "low") || (data18 === "medium")) || (data18 === "high"))){
const err52 = {instancePath:instancePath+"/decisions/" + i0+"/confidence",schemaPath:"#/properties/decisions/items/properties/confidence/enum",keyword:"enum",params:{allowedValues: schema140.properties.decisions.items.properties.confidence.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
}
if(data4.reportOnlySeverity !== undefined){
let data19 = data4.reportOnlySeverity;
if(!((((data19 === "low") || (data19 === "medium")) || (data19 === "high")) || (data19 === "critical"))){
const err53 = {instancePath:instancePath+"/decisions/" + i0+"/reportOnlySeverity",schemaPath:"#/properties/decisions/items/properties/reportOnlySeverity/enum",keyword:"enum",params:{allowedValues: schema140.properties.decisions.items.properties.reportOnlySeverity.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
}
else {
const err54 = {instancePath:instancePath+"/decisions/" + i0,schemaPath:"#/properties/decisions/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
}
}
else {
const err55 = {instancePath:instancePath+"/decisions",schemaPath:"#/properties/decisions/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
}
}
else {
const err56 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
validate36.errors = vErrors;
return errors === 0;
}
validate36.evaluated = {"props":true,"dynamicProps":false,"dynamicItems":false};

