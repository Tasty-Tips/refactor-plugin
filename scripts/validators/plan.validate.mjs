// Generated from schemas/plan.schema.json by scripts/dev/generate-validators.mjs. Do not edit.
"use strict";
export const validate = validate35;
export default validate35;
const schema120 = {"$schema":"https://json-schema.org/draft/2020-12/schema","$id":"plan.schema.json","title":"Refactoring plan","description":"Initiatives built from accepted findings, and the bounded work packages that carry them out, with what consolidation did to the findings on the way (merged, in conflict, kept apart). Written by the architect only; the operator approves a selection of it by digest.","type":"object","additionalProperties":false,"required":["schemaVersion","auditId","planVersion","consolidation","initiatives","workPackages","deferred"],"properties":{"schemaVersion":{"const":1},"auditId":{"$ref":"#/$defs/id"},"planVersion":{"type":"integer","minimum":1},"consolidation":{"description":"What the architect made of findings that concern the same code, across all assignments. Nothing here is decided silently: a merge names what was merged, a conflict is left to the operator.","type":"object","additionalProperties":false,"required":["merges","conflicts","distinct"],"properties":{"merges":{"description":"Findings that describe one cause. The plan holds the finding they are merged into; the others are recorded here and nowhere else in the plan.","type":"array","items":{"type":"object","additionalProperties":false,"required":["into","findingIds","reason"],"properties":{"into":{"description":"The accepted finding that stands for the cause.","$ref":"#/$defs/id"},"findingIds":{"description":"The accepted findings that restate it.","type":"array","minItems":1,"uniqueItems":true,"items":{"$ref":"#/$defs/id"}},"reason":{"type":"string","minLength":1}}}},"conflicts":{"description":"Accepted findings whose recommendations cannot both be carried out. The plan shows each with its options; none of the options is recommended, and at most one can be selected.","type":"array","items":{"type":"object","additionalProperties":false,"required":["id","findingIds","summary","options"],"properties":{"id":{"$ref":"#/$defs/id"},"findingIds":{"type":"array","minItems":2,"uniqueItems":true,"items":{"$ref":"#/$defs/id"}},"summary":{"description":"What the findings disagree on.","type":"string","minLength":1},"options":{"description":"The ways out, each with what it costs. An option that the plan can carry out names its initiative; one without an initiative (doing nothing, something outside the audit) only describes.","type":"array","minItems":2,"items":{"type":"object","additionalProperties":false,"required":["description"],"properties":{"description":{"type":"string","minLength":1},"initiativeId":{"$ref":"#/$defs/id"}}}}}}},"distinct":{"description":"Findings that cite the same code and are neither one cause nor in conflict, with the reason.","type":"array","items":{"type":"object","additionalProperties":false,"required":["findingIds","reason"],"properties":{"findingIds":{"type":"array","minItems":2,"uniqueItems":true,"items":{"$ref":"#/$defs/id"}},"reason":{"type":"string","minLength":1}}}}}},"initiatives":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["id","title","objective","findingIds","alternatives","chosenDesign","risks","prevention","recommended"],"properties":{"id":{"$ref":"#/$defs/id"},"title":{"type":"string","minLength":1},"objective":{"type":"string","minLength":1},"findingIds":{"type":"array","minItems":1,"uniqueItems":true,"items":{"$ref":"#/$defs/id"}},"alternatives":{"description":"The options weighed, doing nothing among them.","type":"array","minItems":2,"items":{"type":"object","additionalProperties":false,"required":["option","tradeoff"],"properties":{"option":{"type":"string","minLength":1},"tradeoff":{"type":"string","minLength":1}}}},"chosenDesign":{"type":"string","minLength":1},"risks":{"type":"array","items":{"type":"string","minLength":1}},"prevention":{"description":"What would keep the cause from coming back, for the operator to judge; no work package carries it out unless it says so. Empty when nothing is worth its upkeep.","type":"array","items":{"type":"object","additionalProperties":false,"required":["kind","proposal"],"properties":{"kind":{"description":"In order of preference: the type system, a deterministic check (a lint rule, an architecture constraint, a compiler option), a shared implementation, a test, documentation, and last an instruction to people or agents.","enum":["type-system","tooling","shared-code","test","documentation","instructions"]},"proposal":{"type":"string","minLength":1}}}},"recommended":{"type":"boolean","description":"True puts the initiative in the plan's recommended group, which is what is put forward when the operator names no selection; false in the optional group."}}}},"workPackages":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["id","initiativeId","findingIds","title","paths","dependsOn","acceptanceCriteria","rollback"],"properties":{"id":{"$ref":"#/$defs/id"},"initiativeId":{"$ref":"#/$defs/id"},"findingIds":{"description":"The findings of the initiative that this work package answers. Accepted findings of type refactoring only: a report-only finding is never carried out by a work package.","type":"array","minItems":1,"uniqueItems":true,"items":{"$ref":"#/$defs/id"}},"title":{"type":"string","minLength":1},"paths":{"description":"The only paths the implementer may change: files, or directories ending in a slash.","type":"array","minItems":1,"uniqueItems":true,"items":{"$ref":"#/$defs/repositoryPath"}},"dependsOn":{"type":"array","uniqueItems":true,"items":{"$ref":"#/$defs/id"}},"acceptanceCriteria":{"type":"array","minItems":1,"items":{"type":"string","minLength":1}},"rollback":{"type":"string","minLength":1},"readOnlyPaths":{"description":"Files outside `paths` that an acceptance criterion names although the work package does not change them.","type":"array","uniqueItems":true,"items":{"$ref":"#/$defs/repositoryPath"}}}}},"deferred":{"description":"Accepted findings left out of every initiative, each with the reason.","type":"array","items":{"type":"object","additionalProperties":false,"required":["findingId","reason"],"properties":{"findingId":{"$ref":"#/$defs/id"},"reason":{"type":"string","minLength":1}}}}},"$defs":{"id":{"description":"An identifier: letters, digits, dot, dash, underscore; starts with a letter or digit.","type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9._-]*$","maxLength":80},"repositoryPath":{"description":"A path relative to the repository root: forward slashes, no leading slash, tilde or drive letter, no '..' segment, no control characters.","type":"string","minLength":1,"pattern":"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"}}};
const schema121 = {"description":"An identifier: letters, digits, dot, dash, underscore; starts with a letter or digit.","type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9._-]*$","maxLength":80};
const schema133 = {"description":"A path relative to the repository root: forward slashes, no leading slash, tilde or drive letter, no '..' segment, no control characters.","type":"string","minLength":1,"pattern":"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"};
import func2 from "./runtime/ucs2length.mjs";
import func0 from "./runtime/equal.mjs";
const func1 = Object.prototype.hasOwnProperty;
const pattern4 = new RegExp("^[A-Za-z0-9][A-Za-z0-9._-]*$", "u");
const pattern16 = new RegExp("^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$", "u");

function validate35(data, {instancePath="", parentData, parentDataProperty, rootData=data, dynamicAnchors={}}={}){
/*# sourceURL="plan.schema.json" */;
let vErrors = null;
let errors = 0;
const evaluated0 = validate35.evaluated;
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
if(data.planVersion === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "planVersion"},message:"must have required property '"+"planVersion"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
if(data.consolidation === undefined){
const err3 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "consolidation"},message:"must have required property '"+"consolidation"+"'"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
if(data.initiatives === undefined){
const err4 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "initiatives"},message:"must have required property '"+"initiatives"+"'"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
if(data.workPackages === undefined){
const err5 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "workPackages"},message:"must have required property '"+"workPackages"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
if(data.deferred === undefined){
const err6 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "deferred"},message:"must have required property '"+"deferred"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
for(const key0 in data){
if(!(((((((key0 === "schemaVersion") || (key0 === "auditId")) || (key0 === "planVersion")) || (key0 === "consolidation")) || (key0 === "initiatives")) || (key0 === "workPackages")) || (key0 === "deferred"))){
const err7 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
if(data.schemaVersion !== undefined){
if(1 !== data.schemaVersion){
const err8 = {instancePath:instancePath+"/schemaVersion",schemaPath:"#/properties/schemaVersion/const",keyword:"const",params:{allowedValue: 1},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
}
if(data.auditId !== undefined){
let data1 = data.auditId;
if(typeof data1 === "string"){
if(func2(data1) > 80){
const err9 = {instancePath:instancePath+"/auditId",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
if(!pattern4.test(data1)){
const err10 = {instancePath:instancePath+"/auditId",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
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
const err11 = {instancePath:instancePath+"/auditId",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
if(data.planVersion !== undefined){
let data2 = data.planVersion;
if(!(((typeof data2 == "number") && (!(data2 % 1) && !isNaN(data2))) && (isFinite(data2)))){
const err12 = {instancePath:instancePath+"/planVersion",schemaPath:"#/properties/planVersion/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
if((typeof data2 == "number") && (isFinite(data2))){
if(data2 < 1 || isNaN(data2)){
const err13 = {instancePath:instancePath+"/planVersion",schemaPath:"#/properties/planVersion/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
if(data.consolidation !== undefined){
let data3 = data.consolidation;
if(data3 && typeof data3 == "object" && !Array.isArray(data3)){
if(data3.merges === undefined){
const err14 = {instancePath:instancePath+"/consolidation",schemaPath:"#/properties/consolidation/required",keyword:"required",params:{missingProperty: "merges"},message:"must have required property '"+"merges"+"'"};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
if(data3.conflicts === undefined){
const err15 = {instancePath:instancePath+"/consolidation",schemaPath:"#/properties/consolidation/required",keyword:"required",params:{missingProperty: "conflicts"},message:"must have required property '"+"conflicts"+"'"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
if(data3.distinct === undefined){
const err16 = {instancePath:instancePath+"/consolidation",schemaPath:"#/properties/consolidation/required",keyword:"required",params:{missingProperty: "distinct"},message:"must have required property '"+"distinct"+"'"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
for(const key1 in data3){
if(!(((key1 === "merges") || (key1 === "conflicts")) || (key1 === "distinct"))){
const err17 = {instancePath:instancePath+"/consolidation",schemaPath:"#/properties/consolidation/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
if(data3.merges !== undefined){
let data4 = data3.merges;
if(Array.isArray(data4)){
const len0 = data4.length;
for(let i0=0; i0<len0; i0++){
let data5 = data4[i0];
if(data5 && typeof data5 == "object" && !Array.isArray(data5)){
if(data5.into === undefined){
const err18 = {instancePath:instancePath+"/consolidation/merges/" + i0,schemaPath:"#/properties/consolidation/properties/merges/items/required",keyword:"required",params:{missingProperty: "into"},message:"must have required property '"+"into"+"'"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
if(data5.findingIds === undefined){
const err19 = {instancePath:instancePath+"/consolidation/merges/" + i0,schemaPath:"#/properties/consolidation/properties/merges/items/required",keyword:"required",params:{missingProperty: "findingIds"},message:"must have required property '"+"findingIds"+"'"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
if(data5.reason === undefined){
const err20 = {instancePath:instancePath+"/consolidation/merges/" + i0,schemaPath:"#/properties/consolidation/properties/merges/items/required",keyword:"required",params:{missingProperty: "reason"},message:"must have required property '"+"reason"+"'"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
for(const key2 in data5){
if(!(((key2 === "into") || (key2 === "findingIds")) || (key2 === "reason"))){
const err21 = {instancePath:instancePath+"/consolidation/merges/" + i0,schemaPath:"#/properties/consolidation/properties/merges/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
if(data5.into !== undefined){
let data6 = data5.into;
if(typeof data6 === "string"){
if(func2(data6) > 80){
const err22 = {instancePath:instancePath+"/consolidation/merges/" + i0+"/into",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
if(!pattern4.test(data6)){
const err23 = {instancePath:instancePath+"/consolidation/merges/" + i0+"/into",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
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
const err24 = {instancePath:instancePath+"/consolidation/merges/" + i0+"/into",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
if(data5.findingIds !== undefined){
let data7 = data5.findingIds;
if(Array.isArray(data7)){
if(data7.length < 1){
const err25 = {instancePath:instancePath+"/consolidation/merges/" + i0+"/findingIds",schemaPath:"#/properties/consolidation/properties/merges/items/properties/findingIds/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
const len1 = data7.length;
for(let i1=0; i1<len1; i1++){
let data8 = data7[i1];
if(typeof data8 === "string"){
if(func2(data8) > 80){
const err26 = {instancePath:instancePath+"/consolidation/merges/" + i0+"/findingIds/" + i1,schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
if(!pattern4.test(data8)){
const err27 = {instancePath:instancePath+"/consolidation/merges/" + i0+"/findingIds/" + i1,schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
else {
const err28 = {instancePath:instancePath+"/consolidation/merges/" + i0+"/findingIds/" + i1,schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
let i2 = data7.length;
let j0;
if(i2 > 1){
outer0:
for(;i2--;){
for(j0 = i2; j0--;){
if(func0(data7[i2], data7[j0])){
const err29 = {instancePath:instancePath+"/consolidation/merges/" + i0+"/findingIds",schemaPath:"#/properties/consolidation/properties/merges/items/properties/findingIds/uniqueItems",keyword:"uniqueItems",params:{i: i2, j: j0},message:"must NOT have duplicate items (items ## "+j0+" and "+i2+" are identical)"};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
break outer0;
}
}
}
}
}
else {
const err30 = {instancePath:instancePath+"/consolidation/merges/" + i0+"/findingIds",schemaPath:"#/properties/consolidation/properties/merges/items/properties/findingIds/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
if(data5.reason !== undefined){
let data9 = data5.reason;
if(typeof data9 === "string"){
if(func2(data9) < 1){
const err31 = {instancePath:instancePath+"/consolidation/merges/" + i0+"/reason",schemaPath:"#/properties/consolidation/properties/merges/items/properties/reason/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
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
const err32 = {instancePath:instancePath+"/consolidation/merges/" + i0+"/reason",schemaPath:"#/properties/consolidation/properties/merges/items/properties/reason/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
}
}
else {
const err33 = {instancePath:instancePath+"/consolidation/merges/" + i0,schemaPath:"#/properties/consolidation/properties/merges/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
}
else {
const err34 = {instancePath:instancePath+"/consolidation/merges",schemaPath:"#/properties/consolidation/properties/merges/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
}
if(data3.conflicts !== undefined){
let data10 = data3.conflicts;
if(Array.isArray(data10)){
const len2 = data10.length;
for(let i3=0; i3<len2; i3++){
let data11 = data10[i3];
if(data11 && typeof data11 == "object" && !Array.isArray(data11)){
if(data11.id === undefined){
const err35 = {instancePath:instancePath+"/consolidation/conflicts/" + i3,schemaPath:"#/properties/consolidation/properties/conflicts/items/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
if(data11.findingIds === undefined){
const err36 = {instancePath:instancePath+"/consolidation/conflicts/" + i3,schemaPath:"#/properties/consolidation/properties/conflicts/items/required",keyword:"required",params:{missingProperty: "findingIds"},message:"must have required property '"+"findingIds"+"'"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
if(data11.summary === undefined){
const err37 = {instancePath:instancePath+"/consolidation/conflicts/" + i3,schemaPath:"#/properties/consolidation/properties/conflicts/items/required",keyword:"required",params:{missingProperty: "summary"},message:"must have required property '"+"summary"+"'"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
if(data11.options === undefined){
const err38 = {instancePath:instancePath+"/consolidation/conflicts/" + i3,schemaPath:"#/properties/consolidation/properties/conflicts/items/required",keyword:"required",params:{missingProperty: "options"},message:"must have required property '"+"options"+"'"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
for(const key3 in data11){
if(!((((key3 === "id") || (key3 === "findingIds")) || (key3 === "summary")) || (key3 === "options"))){
const err39 = {instancePath:instancePath+"/consolidation/conflicts/" + i3,schemaPath:"#/properties/consolidation/properties/conflicts/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key3},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
}
if(data11.id !== undefined){
let data12 = data11.id;
if(typeof data12 === "string"){
if(func2(data12) > 80){
const err40 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/id",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
if(!pattern4.test(data12)){
const err41 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/id",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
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
const err42 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/id",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
if(data11.findingIds !== undefined){
let data13 = data11.findingIds;
if(Array.isArray(data13)){
if(data13.length < 2){
const err43 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/findingIds",schemaPath:"#/properties/consolidation/properties/conflicts/items/properties/findingIds/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
const len3 = data13.length;
for(let i4=0; i4<len3; i4++){
let data14 = data13[i4];
if(typeof data14 === "string"){
if(func2(data14) > 80){
const err44 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/findingIds/" + i4,schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
if(!pattern4.test(data14)){
const err45 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/findingIds/" + i4,schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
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
const err46 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/findingIds/" + i4,schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
let i5 = data13.length;
let j1;
if(i5 > 1){
outer1:
for(;i5--;){
for(j1 = i5; j1--;){
if(func0(data13[i5], data13[j1])){
const err47 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/findingIds",schemaPath:"#/properties/consolidation/properties/conflicts/items/properties/findingIds/uniqueItems",keyword:"uniqueItems",params:{i: i5, j: j1},message:"must NOT have duplicate items (items ## "+j1+" and "+i5+" are identical)"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
break outer1;
}
}
}
}
}
else {
const err48 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/findingIds",schemaPath:"#/properties/consolidation/properties/conflicts/items/properties/findingIds/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
}
if(data11.summary !== undefined){
let data15 = data11.summary;
if(typeof data15 === "string"){
if(func2(data15) < 1){
const err49 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/summary",schemaPath:"#/properties/consolidation/properties/conflicts/items/properties/summary/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
}
else {
const err50 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/summary",schemaPath:"#/properties/consolidation/properties/conflicts/items/properties/summary/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
}
if(data11.options !== undefined){
let data16 = data11.options;
if(Array.isArray(data16)){
if(data16.length < 2){
const err51 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/options",schemaPath:"#/properties/consolidation/properties/conflicts/items/properties/options/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
const len4 = data16.length;
for(let i6=0; i6<len4; i6++){
let data17 = data16[i6];
if(data17 && typeof data17 == "object" && !Array.isArray(data17)){
if(data17.description === undefined){
const err52 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/options/" + i6,schemaPath:"#/properties/consolidation/properties/conflicts/items/properties/options/items/required",keyword:"required",params:{missingProperty: "description"},message:"must have required property '"+"description"+"'"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
for(const key4 in data17){
if(!((key4 === "description") || (key4 === "initiativeId"))){
const err53 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/options/" + i6,schemaPath:"#/properties/consolidation/properties/conflicts/items/properties/options/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key4},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
if(data17.description !== undefined){
let data18 = data17.description;
if(typeof data18 === "string"){
if(func2(data18) < 1){
const err54 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/options/" + i6+"/description",schemaPath:"#/properties/consolidation/properties/conflicts/items/properties/options/items/properties/description/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
}
else {
const err55 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/options/" + i6+"/description",schemaPath:"#/properties/consolidation/properties/conflicts/items/properties/options/items/properties/description/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err55];
}
else {
vErrors.push(err55);
}
errors++;
}
}
if(data17.initiativeId !== undefined){
let data19 = data17.initiativeId;
if(typeof data19 === "string"){
if(func2(data19) > 80){
const err56 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/options/" + i6+"/initiativeId",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
if(!pattern4.test(data19)){
const err57 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/options/" + i6+"/initiativeId",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
}
else {
const err58 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/options/" + i6+"/initiativeId",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
}
}
else {
const err59 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/options/" + i6,schemaPath:"#/properties/consolidation/properties/conflicts/items/properties/options/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
}
else {
const err60 = {instancePath:instancePath+"/consolidation/conflicts/" + i3+"/options",schemaPath:"#/properties/consolidation/properties/conflicts/items/properties/options/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err60];
}
else {
vErrors.push(err60);
}
errors++;
}
}
}
else {
const err61 = {instancePath:instancePath+"/consolidation/conflicts/" + i3,schemaPath:"#/properties/consolidation/properties/conflicts/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
}
}
else {
const err62 = {instancePath:instancePath+"/consolidation/conflicts",schemaPath:"#/properties/consolidation/properties/conflicts/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
}
if(data3.distinct !== undefined){
let data20 = data3.distinct;
if(Array.isArray(data20)){
const len5 = data20.length;
for(let i7=0; i7<len5; i7++){
let data21 = data20[i7];
if(data21 && typeof data21 == "object" && !Array.isArray(data21)){
if(data21.findingIds === undefined){
const err63 = {instancePath:instancePath+"/consolidation/distinct/" + i7,schemaPath:"#/properties/consolidation/properties/distinct/items/required",keyword:"required",params:{missingProperty: "findingIds"},message:"must have required property '"+"findingIds"+"'"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
if(data21.reason === undefined){
const err64 = {instancePath:instancePath+"/consolidation/distinct/" + i7,schemaPath:"#/properties/consolidation/properties/distinct/items/required",keyword:"required",params:{missingProperty: "reason"},message:"must have required property '"+"reason"+"'"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
for(const key5 in data21){
if(!((key5 === "findingIds") || (key5 === "reason"))){
const err65 = {instancePath:instancePath+"/consolidation/distinct/" + i7,schemaPath:"#/properties/consolidation/properties/distinct/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key5},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
}
if(data21.findingIds !== undefined){
let data22 = data21.findingIds;
if(Array.isArray(data22)){
if(data22.length < 2){
const err66 = {instancePath:instancePath+"/consolidation/distinct/" + i7+"/findingIds",schemaPath:"#/properties/consolidation/properties/distinct/items/properties/findingIds/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
const len6 = data22.length;
for(let i8=0; i8<len6; i8++){
let data23 = data22[i8];
if(typeof data23 === "string"){
if(func2(data23) > 80){
const err67 = {instancePath:instancePath+"/consolidation/distinct/" + i7+"/findingIds/" + i8,schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
if(!pattern4.test(data23)){
const err68 = {instancePath:instancePath+"/consolidation/distinct/" + i7+"/findingIds/" + i8,schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err68];
}
else {
vErrors.push(err68);
}
errors++;
}
}
else {
const err69 = {instancePath:instancePath+"/consolidation/distinct/" + i7+"/findingIds/" + i8,schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
}
let i9 = data22.length;
let j2;
if(i9 > 1){
outer2:
for(;i9--;){
for(j2 = i9; j2--;){
if(func0(data22[i9], data22[j2])){
const err70 = {instancePath:instancePath+"/consolidation/distinct/" + i7+"/findingIds",schemaPath:"#/properties/consolidation/properties/distinct/items/properties/findingIds/uniqueItems",keyword:"uniqueItems",params:{i: i9, j: j2},message:"must NOT have duplicate items (items ## "+j2+" and "+i9+" are identical)"};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
break outer2;
}
}
}
}
}
else {
const err71 = {instancePath:instancePath+"/consolidation/distinct/" + i7+"/findingIds",schemaPath:"#/properties/consolidation/properties/distinct/items/properties/findingIds/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
}
if(data21.reason !== undefined){
let data24 = data21.reason;
if(typeof data24 === "string"){
if(func2(data24) < 1){
const err72 = {instancePath:instancePath+"/consolidation/distinct/" + i7+"/reason",schemaPath:"#/properties/consolidation/properties/distinct/items/properties/reason/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
}
else {
const err73 = {instancePath:instancePath+"/consolidation/distinct/" + i7+"/reason",schemaPath:"#/properties/consolidation/properties/distinct/items/properties/reason/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err73];
}
else {
vErrors.push(err73);
}
errors++;
}
}
}
else {
const err74 = {instancePath:instancePath+"/consolidation/distinct/" + i7,schemaPath:"#/properties/consolidation/properties/distinct/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err74];
}
else {
vErrors.push(err74);
}
errors++;
}
}
}
else {
const err75 = {instancePath:instancePath+"/consolidation/distinct",schemaPath:"#/properties/consolidation/properties/distinct/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err75];
}
else {
vErrors.push(err75);
}
errors++;
}
}
}
else {
const err76 = {instancePath:instancePath+"/consolidation",schemaPath:"#/properties/consolidation/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
}
if(data.initiatives !== undefined){
let data25 = data.initiatives;
if(Array.isArray(data25)){
const len7 = data25.length;
for(let i10=0; i10<len7; i10++){
let data26 = data25[i10];
if(data26 && typeof data26 == "object" && !Array.isArray(data26)){
if(data26.id === undefined){
const err77 = {instancePath:instancePath+"/initiatives/" + i10,schemaPath:"#/properties/initiatives/items/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
}
if(data26.title === undefined){
const err78 = {instancePath:instancePath+"/initiatives/" + i10,schemaPath:"#/properties/initiatives/items/required",keyword:"required",params:{missingProperty: "title"},message:"must have required property '"+"title"+"'"};
if(vErrors === null){
vErrors = [err78];
}
else {
vErrors.push(err78);
}
errors++;
}
if(data26.objective === undefined){
const err79 = {instancePath:instancePath+"/initiatives/" + i10,schemaPath:"#/properties/initiatives/items/required",keyword:"required",params:{missingProperty: "objective"},message:"must have required property '"+"objective"+"'"};
if(vErrors === null){
vErrors = [err79];
}
else {
vErrors.push(err79);
}
errors++;
}
if(data26.findingIds === undefined){
const err80 = {instancePath:instancePath+"/initiatives/" + i10,schemaPath:"#/properties/initiatives/items/required",keyword:"required",params:{missingProperty: "findingIds"},message:"must have required property '"+"findingIds"+"'"};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
if(data26.alternatives === undefined){
const err81 = {instancePath:instancePath+"/initiatives/" + i10,schemaPath:"#/properties/initiatives/items/required",keyword:"required",params:{missingProperty: "alternatives"},message:"must have required property '"+"alternatives"+"'"};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
}
if(data26.chosenDesign === undefined){
const err82 = {instancePath:instancePath+"/initiatives/" + i10,schemaPath:"#/properties/initiatives/items/required",keyword:"required",params:{missingProperty: "chosenDesign"},message:"must have required property '"+"chosenDesign"+"'"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
if(data26.risks === undefined){
const err83 = {instancePath:instancePath+"/initiatives/" + i10,schemaPath:"#/properties/initiatives/items/required",keyword:"required",params:{missingProperty: "risks"},message:"must have required property '"+"risks"+"'"};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
if(data26.prevention === undefined){
const err84 = {instancePath:instancePath+"/initiatives/" + i10,schemaPath:"#/properties/initiatives/items/required",keyword:"required",params:{missingProperty: "prevention"},message:"must have required property '"+"prevention"+"'"};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
if(data26.recommended === undefined){
const err85 = {instancePath:instancePath+"/initiatives/" + i10,schemaPath:"#/properties/initiatives/items/required",keyword:"required",params:{missingProperty: "recommended"},message:"must have required property '"+"recommended"+"'"};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
}
for(const key6 in data26){
if(!(func1.call(schema120.properties.initiatives.items.properties, key6))){
const err86 = {instancePath:instancePath+"/initiatives/" + i10,schemaPath:"#/properties/initiatives/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key6},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
}
}
if(data26.id !== undefined){
let data27 = data26.id;
if(typeof data27 === "string"){
if(func2(data27) > 80){
const err87 = {instancePath:instancePath+"/initiatives/" + i10+"/id",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err87];
}
else {
vErrors.push(err87);
}
errors++;
}
if(!pattern4.test(data27)){
const err88 = {instancePath:instancePath+"/initiatives/" + i10+"/id",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
}
else {
const err89 = {instancePath:instancePath+"/initiatives/" + i10+"/id",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err89];
}
else {
vErrors.push(err89);
}
errors++;
}
}
if(data26.title !== undefined){
let data28 = data26.title;
if(typeof data28 === "string"){
if(func2(data28) < 1){
const err90 = {instancePath:instancePath+"/initiatives/" + i10+"/title",schemaPath:"#/properties/initiatives/items/properties/title/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err90];
}
else {
vErrors.push(err90);
}
errors++;
}
}
else {
const err91 = {instancePath:instancePath+"/initiatives/" + i10+"/title",schemaPath:"#/properties/initiatives/items/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err91];
}
else {
vErrors.push(err91);
}
errors++;
}
}
if(data26.objective !== undefined){
let data29 = data26.objective;
if(typeof data29 === "string"){
if(func2(data29) < 1){
const err92 = {instancePath:instancePath+"/initiatives/" + i10+"/objective",schemaPath:"#/properties/initiatives/items/properties/objective/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err92];
}
else {
vErrors.push(err92);
}
errors++;
}
}
else {
const err93 = {instancePath:instancePath+"/initiatives/" + i10+"/objective",schemaPath:"#/properties/initiatives/items/properties/objective/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err93];
}
else {
vErrors.push(err93);
}
errors++;
}
}
if(data26.findingIds !== undefined){
let data30 = data26.findingIds;
if(Array.isArray(data30)){
if(data30.length < 1){
const err94 = {instancePath:instancePath+"/initiatives/" + i10+"/findingIds",schemaPath:"#/properties/initiatives/items/properties/findingIds/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err94];
}
else {
vErrors.push(err94);
}
errors++;
}
const len8 = data30.length;
for(let i11=0; i11<len8; i11++){
let data31 = data30[i11];
if(typeof data31 === "string"){
if(func2(data31) > 80){
const err95 = {instancePath:instancePath+"/initiatives/" + i10+"/findingIds/" + i11,schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err95];
}
else {
vErrors.push(err95);
}
errors++;
}
if(!pattern4.test(data31)){
const err96 = {instancePath:instancePath+"/initiatives/" + i10+"/findingIds/" + i11,schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err96];
}
else {
vErrors.push(err96);
}
errors++;
}
}
else {
const err97 = {instancePath:instancePath+"/initiatives/" + i10+"/findingIds/" + i11,schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err97];
}
else {
vErrors.push(err97);
}
errors++;
}
}
let i12 = data30.length;
let j3;
if(i12 > 1){
outer3:
for(;i12--;){
for(j3 = i12; j3--;){
if(func0(data30[i12], data30[j3])){
const err98 = {instancePath:instancePath+"/initiatives/" + i10+"/findingIds",schemaPath:"#/properties/initiatives/items/properties/findingIds/uniqueItems",keyword:"uniqueItems",params:{i: i12, j: j3},message:"must NOT have duplicate items (items ## "+j3+" and "+i12+" are identical)"};
if(vErrors === null){
vErrors = [err98];
}
else {
vErrors.push(err98);
}
errors++;
break outer3;
}
}
}
}
}
else {
const err99 = {instancePath:instancePath+"/initiatives/" + i10+"/findingIds",schemaPath:"#/properties/initiatives/items/properties/findingIds/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err99];
}
else {
vErrors.push(err99);
}
errors++;
}
}
if(data26.alternatives !== undefined){
let data32 = data26.alternatives;
if(Array.isArray(data32)){
if(data32.length < 2){
const err100 = {instancePath:instancePath+"/initiatives/" + i10+"/alternatives",schemaPath:"#/properties/initiatives/items/properties/alternatives/minItems",keyword:"minItems",params:{limit: 2},message:"must NOT have fewer than 2 items"};
if(vErrors === null){
vErrors = [err100];
}
else {
vErrors.push(err100);
}
errors++;
}
const len9 = data32.length;
for(let i13=0; i13<len9; i13++){
let data33 = data32[i13];
if(data33 && typeof data33 == "object" && !Array.isArray(data33)){
if(data33.option === undefined){
const err101 = {instancePath:instancePath+"/initiatives/" + i10+"/alternatives/" + i13,schemaPath:"#/properties/initiatives/items/properties/alternatives/items/required",keyword:"required",params:{missingProperty: "option"},message:"must have required property '"+"option"+"'"};
if(vErrors === null){
vErrors = [err101];
}
else {
vErrors.push(err101);
}
errors++;
}
if(data33.tradeoff === undefined){
const err102 = {instancePath:instancePath+"/initiatives/" + i10+"/alternatives/" + i13,schemaPath:"#/properties/initiatives/items/properties/alternatives/items/required",keyword:"required",params:{missingProperty: "tradeoff"},message:"must have required property '"+"tradeoff"+"'"};
if(vErrors === null){
vErrors = [err102];
}
else {
vErrors.push(err102);
}
errors++;
}
for(const key7 in data33){
if(!((key7 === "option") || (key7 === "tradeoff"))){
const err103 = {instancePath:instancePath+"/initiatives/" + i10+"/alternatives/" + i13,schemaPath:"#/properties/initiatives/items/properties/alternatives/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key7},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err103];
}
else {
vErrors.push(err103);
}
errors++;
}
}
if(data33.option !== undefined){
let data34 = data33.option;
if(typeof data34 === "string"){
if(func2(data34) < 1){
const err104 = {instancePath:instancePath+"/initiatives/" + i10+"/alternatives/" + i13+"/option",schemaPath:"#/properties/initiatives/items/properties/alternatives/items/properties/option/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err104];
}
else {
vErrors.push(err104);
}
errors++;
}
}
else {
const err105 = {instancePath:instancePath+"/initiatives/" + i10+"/alternatives/" + i13+"/option",schemaPath:"#/properties/initiatives/items/properties/alternatives/items/properties/option/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err105];
}
else {
vErrors.push(err105);
}
errors++;
}
}
if(data33.tradeoff !== undefined){
let data35 = data33.tradeoff;
if(typeof data35 === "string"){
if(func2(data35) < 1){
const err106 = {instancePath:instancePath+"/initiatives/" + i10+"/alternatives/" + i13+"/tradeoff",schemaPath:"#/properties/initiatives/items/properties/alternatives/items/properties/tradeoff/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err106];
}
else {
vErrors.push(err106);
}
errors++;
}
}
else {
const err107 = {instancePath:instancePath+"/initiatives/" + i10+"/alternatives/" + i13+"/tradeoff",schemaPath:"#/properties/initiatives/items/properties/alternatives/items/properties/tradeoff/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err107];
}
else {
vErrors.push(err107);
}
errors++;
}
}
}
else {
const err108 = {instancePath:instancePath+"/initiatives/" + i10+"/alternatives/" + i13,schemaPath:"#/properties/initiatives/items/properties/alternatives/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err108];
}
else {
vErrors.push(err108);
}
errors++;
}
}
}
else {
const err109 = {instancePath:instancePath+"/initiatives/" + i10+"/alternatives",schemaPath:"#/properties/initiatives/items/properties/alternatives/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err109];
}
else {
vErrors.push(err109);
}
errors++;
}
}
if(data26.chosenDesign !== undefined){
let data36 = data26.chosenDesign;
if(typeof data36 === "string"){
if(func2(data36) < 1){
const err110 = {instancePath:instancePath+"/initiatives/" + i10+"/chosenDesign",schemaPath:"#/properties/initiatives/items/properties/chosenDesign/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err110];
}
else {
vErrors.push(err110);
}
errors++;
}
}
else {
const err111 = {instancePath:instancePath+"/initiatives/" + i10+"/chosenDesign",schemaPath:"#/properties/initiatives/items/properties/chosenDesign/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err111];
}
else {
vErrors.push(err111);
}
errors++;
}
}
if(data26.risks !== undefined){
let data37 = data26.risks;
if(Array.isArray(data37)){
const len10 = data37.length;
for(let i14=0; i14<len10; i14++){
let data38 = data37[i14];
if(typeof data38 === "string"){
if(func2(data38) < 1){
const err112 = {instancePath:instancePath+"/initiatives/" + i10+"/risks/" + i14,schemaPath:"#/properties/initiatives/items/properties/risks/items/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err112];
}
else {
vErrors.push(err112);
}
errors++;
}
}
else {
const err113 = {instancePath:instancePath+"/initiatives/" + i10+"/risks/" + i14,schemaPath:"#/properties/initiatives/items/properties/risks/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err113];
}
else {
vErrors.push(err113);
}
errors++;
}
}
}
else {
const err114 = {instancePath:instancePath+"/initiatives/" + i10+"/risks",schemaPath:"#/properties/initiatives/items/properties/risks/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err114];
}
else {
vErrors.push(err114);
}
errors++;
}
}
if(data26.prevention !== undefined){
let data39 = data26.prevention;
if(Array.isArray(data39)){
const len11 = data39.length;
for(let i15=0; i15<len11; i15++){
let data40 = data39[i15];
if(data40 && typeof data40 == "object" && !Array.isArray(data40)){
if(data40.kind === undefined){
const err115 = {instancePath:instancePath+"/initiatives/" + i10+"/prevention/" + i15,schemaPath:"#/properties/initiatives/items/properties/prevention/items/required",keyword:"required",params:{missingProperty: "kind"},message:"must have required property '"+"kind"+"'"};
if(vErrors === null){
vErrors = [err115];
}
else {
vErrors.push(err115);
}
errors++;
}
if(data40.proposal === undefined){
const err116 = {instancePath:instancePath+"/initiatives/" + i10+"/prevention/" + i15,schemaPath:"#/properties/initiatives/items/properties/prevention/items/required",keyword:"required",params:{missingProperty: "proposal"},message:"must have required property '"+"proposal"+"'"};
if(vErrors === null){
vErrors = [err116];
}
else {
vErrors.push(err116);
}
errors++;
}
for(const key8 in data40){
if(!((key8 === "kind") || (key8 === "proposal"))){
const err117 = {instancePath:instancePath+"/initiatives/" + i10+"/prevention/" + i15,schemaPath:"#/properties/initiatives/items/properties/prevention/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key8},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err117];
}
else {
vErrors.push(err117);
}
errors++;
}
}
if(data40.kind !== undefined){
let data41 = data40.kind;
if(!((((((data41 === "type-system") || (data41 === "tooling")) || (data41 === "shared-code")) || (data41 === "test")) || (data41 === "documentation")) || (data41 === "instructions"))){
const err118 = {instancePath:instancePath+"/initiatives/" + i10+"/prevention/" + i15+"/kind",schemaPath:"#/properties/initiatives/items/properties/prevention/items/properties/kind/enum",keyword:"enum",params:{allowedValues: schema120.properties.initiatives.items.properties.prevention.items.properties.kind.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err118];
}
else {
vErrors.push(err118);
}
errors++;
}
}
if(data40.proposal !== undefined){
let data42 = data40.proposal;
if(typeof data42 === "string"){
if(func2(data42) < 1){
const err119 = {instancePath:instancePath+"/initiatives/" + i10+"/prevention/" + i15+"/proposal",schemaPath:"#/properties/initiatives/items/properties/prevention/items/properties/proposal/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err119];
}
else {
vErrors.push(err119);
}
errors++;
}
}
else {
const err120 = {instancePath:instancePath+"/initiatives/" + i10+"/prevention/" + i15+"/proposal",schemaPath:"#/properties/initiatives/items/properties/prevention/items/properties/proposal/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err120];
}
else {
vErrors.push(err120);
}
errors++;
}
}
}
else {
const err121 = {instancePath:instancePath+"/initiatives/" + i10+"/prevention/" + i15,schemaPath:"#/properties/initiatives/items/properties/prevention/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err121];
}
else {
vErrors.push(err121);
}
errors++;
}
}
}
else {
const err122 = {instancePath:instancePath+"/initiatives/" + i10+"/prevention",schemaPath:"#/properties/initiatives/items/properties/prevention/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err122];
}
else {
vErrors.push(err122);
}
errors++;
}
}
if(data26.recommended !== undefined){
if(typeof data26.recommended !== "boolean"){
const err123 = {instancePath:instancePath+"/initiatives/" + i10+"/recommended",schemaPath:"#/properties/initiatives/items/properties/recommended/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err123];
}
else {
vErrors.push(err123);
}
errors++;
}
}
}
else {
const err124 = {instancePath:instancePath+"/initiatives/" + i10,schemaPath:"#/properties/initiatives/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err124];
}
else {
vErrors.push(err124);
}
errors++;
}
}
}
else {
const err125 = {instancePath:instancePath+"/initiatives",schemaPath:"#/properties/initiatives/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err125];
}
else {
vErrors.push(err125);
}
errors++;
}
}
if(data.workPackages !== undefined){
let data44 = data.workPackages;
if(Array.isArray(data44)){
const len12 = data44.length;
for(let i16=0; i16<len12; i16++){
let data45 = data44[i16];
if(data45 && typeof data45 == "object" && !Array.isArray(data45)){
if(data45.id === undefined){
const err126 = {instancePath:instancePath+"/workPackages/" + i16,schemaPath:"#/properties/workPackages/items/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err126];
}
else {
vErrors.push(err126);
}
errors++;
}
if(data45.initiativeId === undefined){
const err127 = {instancePath:instancePath+"/workPackages/" + i16,schemaPath:"#/properties/workPackages/items/required",keyword:"required",params:{missingProperty: "initiativeId"},message:"must have required property '"+"initiativeId"+"'"};
if(vErrors === null){
vErrors = [err127];
}
else {
vErrors.push(err127);
}
errors++;
}
if(data45.findingIds === undefined){
const err128 = {instancePath:instancePath+"/workPackages/" + i16,schemaPath:"#/properties/workPackages/items/required",keyword:"required",params:{missingProperty: "findingIds"},message:"must have required property '"+"findingIds"+"'"};
if(vErrors === null){
vErrors = [err128];
}
else {
vErrors.push(err128);
}
errors++;
}
if(data45.title === undefined){
const err129 = {instancePath:instancePath+"/workPackages/" + i16,schemaPath:"#/properties/workPackages/items/required",keyword:"required",params:{missingProperty: "title"},message:"must have required property '"+"title"+"'"};
if(vErrors === null){
vErrors = [err129];
}
else {
vErrors.push(err129);
}
errors++;
}
if(data45.paths === undefined){
const err130 = {instancePath:instancePath+"/workPackages/" + i16,schemaPath:"#/properties/workPackages/items/required",keyword:"required",params:{missingProperty: "paths"},message:"must have required property '"+"paths"+"'"};
if(vErrors === null){
vErrors = [err130];
}
else {
vErrors.push(err130);
}
errors++;
}
if(data45.dependsOn === undefined){
const err131 = {instancePath:instancePath+"/workPackages/" + i16,schemaPath:"#/properties/workPackages/items/required",keyword:"required",params:{missingProperty: "dependsOn"},message:"must have required property '"+"dependsOn"+"'"};
if(vErrors === null){
vErrors = [err131];
}
else {
vErrors.push(err131);
}
errors++;
}
if(data45.acceptanceCriteria === undefined){
const err132 = {instancePath:instancePath+"/workPackages/" + i16,schemaPath:"#/properties/workPackages/items/required",keyword:"required",params:{missingProperty: "acceptanceCriteria"},message:"must have required property '"+"acceptanceCriteria"+"'"};
if(vErrors === null){
vErrors = [err132];
}
else {
vErrors.push(err132);
}
errors++;
}
if(data45.rollback === undefined){
const err133 = {instancePath:instancePath+"/workPackages/" + i16,schemaPath:"#/properties/workPackages/items/required",keyword:"required",params:{missingProperty: "rollback"},message:"must have required property '"+"rollback"+"'"};
if(vErrors === null){
vErrors = [err133];
}
else {
vErrors.push(err133);
}
errors++;
}
for(const key9 in data45){
if(!(func1.call(schema120.properties.workPackages.items.properties, key9))){
const err134 = {instancePath:instancePath+"/workPackages/" + i16,schemaPath:"#/properties/workPackages/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key9},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err134];
}
else {
vErrors.push(err134);
}
errors++;
}
}
if(data45.id !== undefined){
let data46 = data45.id;
if(typeof data46 === "string"){
if(func2(data46) > 80){
const err135 = {instancePath:instancePath+"/workPackages/" + i16+"/id",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err135];
}
else {
vErrors.push(err135);
}
errors++;
}
if(!pattern4.test(data46)){
const err136 = {instancePath:instancePath+"/workPackages/" + i16+"/id",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err136];
}
else {
vErrors.push(err136);
}
errors++;
}
}
else {
const err137 = {instancePath:instancePath+"/workPackages/" + i16+"/id",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err137];
}
else {
vErrors.push(err137);
}
errors++;
}
}
if(data45.initiativeId !== undefined){
let data47 = data45.initiativeId;
if(typeof data47 === "string"){
if(func2(data47) > 80){
const err138 = {instancePath:instancePath+"/workPackages/" + i16+"/initiativeId",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err138];
}
else {
vErrors.push(err138);
}
errors++;
}
if(!pattern4.test(data47)){
const err139 = {instancePath:instancePath+"/workPackages/" + i16+"/initiativeId",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err139];
}
else {
vErrors.push(err139);
}
errors++;
}
}
else {
const err140 = {instancePath:instancePath+"/workPackages/" + i16+"/initiativeId",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err140];
}
else {
vErrors.push(err140);
}
errors++;
}
}
if(data45.findingIds !== undefined){
let data48 = data45.findingIds;
if(Array.isArray(data48)){
if(data48.length < 1){
const err141 = {instancePath:instancePath+"/workPackages/" + i16+"/findingIds",schemaPath:"#/properties/workPackages/items/properties/findingIds/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err141];
}
else {
vErrors.push(err141);
}
errors++;
}
const len13 = data48.length;
for(let i17=0; i17<len13; i17++){
let data49 = data48[i17];
if(typeof data49 === "string"){
if(func2(data49) > 80){
const err142 = {instancePath:instancePath+"/workPackages/" + i16+"/findingIds/" + i17,schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err142];
}
else {
vErrors.push(err142);
}
errors++;
}
if(!pattern4.test(data49)){
const err143 = {instancePath:instancePath+"/workPackages/" + i16+"/findingIds/" + i17,schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err143];
}
else {
vErrors.push(err143);
}
errors++;
}
}
else {
const err144 = {instancePath:instancePath+"/workPackages/" + i16+"/findingIds/" + i17,schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err144];
}
else {
vErrors.push(err144);
}
errors++;
}
}
let i18 = data48.length;
let j4;
if(i18 > 1){
outer4:
for(;i18--;){
for(j4 = i18; j4--;){
if(func0(data48[i18], data48[j4])){
const err145 = {instancePath:instancePath+"/workPackages/" + i16+"/findingIds",schemaPath:"#/properties/workPackages/items/properties/findingIds/uniqueItems",keyword:"uniqueItems",params:{i: i18, j: j4},message:"must NOT have duplicate items (items ## "+j4+" and "+i18+" are identical)"};
if(vErrors === null){
vErrors = [err145];
}
else {
vErrors.push(err145);
}
errors++;
break outer4;
}
}
}
}
}
else {
const err146 = {instancePath:instancePath+"/workPackages/" + i16+"/findingIds",schemaPath:"#/properties/workPackages/items/properties/findingIds/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err146];
}
else {
vErrors.push(err146);
}
errors++;
}
}
if(data45.title !== undefined){
let data50 = data45.title;
if(typeof data50 === "string"){
if(func2(data50) < 1){
const err147 = {instancePath:instancePath+"/workPackages/" + i16+"/title",schemaPath:"#/properties/workPackages/items/properties/title/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err147];
}
else {
vErrors.push(err147);
}
errors++;
}
}
else {
const err148 = {instancePath:instancePath+"/workPackages/" + i16+"/title",schemaPath:"#/properties/workPackages/items/properties/title/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err148];
}
else {
vErrors.push(err148);
}
errors++;
}
}
if(data45.paths !== undefined){
let data51 = data45.paths;
if(Array.isArray(data51)){
if(data51.length < 1){
const err149 = {instancePath:instancePath+"/workPackages/" + i16+"/paths",schemaPath:"#/properties/workPackages/items/properties/paths/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err149];
}
else {
vErrors.push(err149);
}
errors++;
}
const len14 = data51.length;
for(let i19=0; i19<len14; i19++){
let data52 = data51[i19];
if(typeof data52 === "string"){
if(func2(data52) < 1){
const err150 = {instancePath:instancePath+"/workPackages/" + i16+"/paths/" + i19,schemaPath:"#/$defs/repositoryPath/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err150];
}
else {
vErrors.push(err150);
}
errors++;
}
if(!pattern16.test(data52)){
const err151 = {instancePath:instancePath+"/workPackages/" + i16+"/paths/" + i19,schemaPath:"#/$defs/repositoryPath/pattern",keyword:"pattern",params:{pattern: "^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},message:"must match pattern \""+"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"+"\""};
if(vErrors === null){
vErrors = [err151];
}
else {
vErrors.push(err151);
}
errors++;
}
}
else {
const err152 = {instancePath:instancePath+"/workPackages/" + i16+"/paths/" + i19,schemaPath:"#/$defs/repositoryPath/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err152];
}
else {
vErrors.push(err152);
}
errors++;
}
}
let i20 = data51.length;
let j5;
if(i20 > 1){
outer5:
for(;i20--;){
for(j5 = i20; j5--;){
if(func0(data51[i20], data51[j5])){
const err153 = {instancePath:instancePath+"/workPackages/" + i16+"/paths",schemaPath:"#/properties/workPackages/items/properties/paths/uniqueItems",keyword:"uniqueItems",params:{i: i20, j: j5},message:"must NOT have duplicate items (items ## "+j5+" and "+i20+" are identical)"};
if(vErrors === null){
vErrors = [err153];
}
else {
vErrors.push(err153);
}
errors++;
break outer5;
}
}
}
}
}
else {
const err154 = {instancePath:instancePath+"/workPackages/" + i16+"/paths",schemaPath:"#/properties/workPackages/items/properties/paths/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err154];
}
else {
vErrors.push(err154);
}
errors++;
}
}
if(data45.dependsOn !== undefined){
let data53 = data45.dependsOn;
if(Array.isArray(data53)){
const len15 = data53.length;
for(let i21=0; i21<len15; i21++){
let data54 = data53[i21];
if(typeof data54 === "string"){
if(func2(data54) > 80){
const err155 = {instancePath:instancePath+"/workPackages/" + i16+"/dependsOn/" + i21,schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err155];
}
else {
vErrors.push(err155);
}
errors++;
}
if(!pattern4.test(data54)){
const err156 = {instancePath:instancePath+"/workPackages/" + i16+"/dependsOn/" + i21,schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err156];
}
else {
vErrors.push(err156);
}
errors++;
}
}
else {
const err157 = {instancePath:instancePath+"/workPackages/" + i16+"/dependsOn/" + i21,schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err157];
}
else {
vErrors.push(err157);
}
errors++;
}
}
let i22 = data53.length;
let j6;
if(i22 > 1){
outer6:
for(;i22--;){
for(j6 = i22; j6--;){
if(func0(data53[i22], data53[j6])){
const err158 = {instancePath:instancePath+"/workPackages/" + i16+"/dependsOn",schemaPath:"#/properties/workPackages/items/properties/dependsOn/uniqueItems",keyword:"uniqueItems",params:{i: i22, j: j6},message:"must NOT have duplicate items (items ## "+j6+" and "+i22+" are identical)"};
if(vErrors === null){
vErrors = [err158];
}
else {
vErrors.push(err158);
}
errors++;
break outer6;
}
}
}
}
}
else {
const err159 = {instancePath:instancePath+"/workPackages/" + i16+"/dependsOn",schemaPath:"#/properties/workPackages/items/properties/dependsOn/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err159];
}
else {
vErrors.push(err159);
}
errors++;
}
}
if(data45.acceptanceCriteria !== undefined){
let data55 = data45.acceptanceCriteria;
if(Array.isArray(data55)){
if(data55.length < 1){
const err160 = {instancePath:instancePath+"/workPackages/" + i16+"/acceptanceCriteria",schemaPath:"#/properties/workPackages/items/properties/acceptanceCriteria/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err160];
}
else {
vErrors.push(err160);
}
errors++;
}
const len16 = data55.length;
for(let i23=0; i23<len16; i23++){
let data56 = data55[i23];
if(typeof data56 === "string"){
if(func2(data56) < 1){
const err161 = {instancePath:instancePath+"/workPackages/" + i16+"/acceptanceCriteria/" + i23,schemaPath:"#/properties/workPackages/items/properties/acceptanceCriteria/items/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err161];
}
else {
vErrors.push(err161);
}
errors++;
}
}
else {
const err162 = {instancePath:instancePath+"/workPackages/" + i16+"/acceptanceCriteria/" + i23,schemaPath:"#/properties/workPackages/items/properties/acceptanceCriteria/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err162];
}
else {
vErrors.push(err162);
}
errors++;
}
}
}
else {
const err163 = {instancePath:instancePath+"/workPackages/" + i16+"/acceptanceCriteria",schemaPath:"#/properties/workPackages/items/properties/acceptanceCriteria/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err163];
}
else {
vErrors.push(err163);
}
errors++;
}
}
if(data45.rollback !== undefined){
let data57 = data45.rollback;
if(typeof data57 === "string"){
if(func2(data57) < 1){
const err164 = {instancePath:instancePath+"/workPackages/" + i16+"/rollback",schemaPath:"#/properties/workPackages/items/properties/rollback/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err164];
}
else {
vErrors.push(err164);
}
errors++;
}
}
else {
const err165 = {instancePath:instancePath+"/workPackages/" + i16+"/rollback",schemaPath:"#/properties/workPackages/items/properties/rollback/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err165];
}
else {
vErrors.push(err165);
}
errors++;
}
}
if(data45.readOnlyPaths !== undefined){
let data58 = data45.readOnlyPaths;
if(Array.isArray(data58)){
const len17 = data58.length;
for(let i24=0; i24<len17; i24++){
let data59 = data58[i24];
if(typeof data59 === "string"){
if(func2(data59) < 1){
const err166 = {instancePath:instancePath+"/workPackages/" + i16+"/readOnlyPaths/" + i24,schemaPath:"#/$defs/repositoryPath/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err166];
}
else {
vErrors.push(err166);
}
errors++;
}
if(!pattern16.test(data59)){
const err167 = {instancePath:instancePath+"/workPackages/" + i16+"/readOnlyPaths/" + i24,schemaPath:"#/$defs/repositoryPath/pattern",keyword:"pattern",params:{pattern: "^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},message:"must match pattern \""+"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"+"\""};
if(vErrors === null){
vErrors = [err167];
}
else {
vErrors.push(err167);
}
errors++;
}
}
else {
const err168 = {instancePath:instancePath+"/workPackages/" + i16+"/readOnlyPaths/" + i24,schemaPath:"#/$defs/repositoryPath/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err168];
}
else {
vErrors.push(err168);
}
errors++;
}
}
let i25 = data58.length;
let j7;
if(i25 > 1){
outer7:
for(;i25--;){
for(j7 = i25; j7--;){
if(func0(data58[i25], data58[j7])){
const err169 = {instancePath:instancePath+"/workPackages/" + i16+"/readOnlyPaths",schemaPath:"#/properties/workPackages/items/properties/readOnlyPaths/uniqueItems",keyword:"uniqueItems",params:{i: i25, j: j7},message:"must NOT have duplicate items (items ## "+j7+" and "+i25+" are identical)"};
if(vErrors === null){
vErrors = [err169];
}
else {
vErrors.push(err169);
}
errors++;
break outer7;
}
}
}
}
}
else {
const err170 = {instancePath:instancePath+"/workPackages/" + i16+"/readOnlyPaths",schemaPath:"#/properties/workPackages/items/properties/readOnlyPaths/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err170];
}
else {
vErrors.push(err170);
}
errors++;
}
}
}
else {
const err171 = {instancePath:instancePath+"/workPackages/" + i16,schemaPath:"#/properties/workPackages/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err171];
}
else {
vErrors.push(err171);
}
errors++;
}
}
}
else {
const err172 = {instancePath:instancePath+"/workPackages",schemaPath:"#/properties/workPackages/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err172];
}
else {
vErrors.push(err172);
}
errors++;
}
}
if(data.deferred !== undefined){
let data60 = data.deferred;
if(Array.isArray(data60)){
const len18 = data60.length;
for(let i26=0; i26<len18; i26++){
let data61 = data60[i26];
if(data61 && typeof data61 == "object" && !Array.isArray(data61)){
if(data61.findingId === undefined){
const err173 = {instancePath:instancePath+"/deferred/" + i26,schemaPath:"#/properties/deferred/items/required",keyword:"required",params:{missingProperty: "findingId"},message:"must have required property '"+"findingId"+"'"};
if(vErrors === null){
vErrors = [err173];
}
else {
vErrors.push(err173);
}
errors++;
}
if(data61.reason === undefined){
const err174 = {instancePath:instancePath+"/deferred/" + i26,schemaPath:"#/properties/deferred/items/required",keyword:"required",params:{missingProperty: "reason"},message:"must have required property '"+"reason"+"'"};
if(vErrors === null){
vErrors = [err174];
}
else {
vErrors.push(err174);
}
errors++;
}
for(const key10 in data61){
if(!((key10 === "findingId") || (key10 === "reason"))){
const err175 = {instancePath:instancePath+"/deferred/" + i26,schemaPath:"#/properties/deferred/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key10},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err175];
}
else {
vErrors.push(err175);
}
errors++;
}
}
if(data61.findingId !== undefined){
let data62 = data61.findingId;
if(typeof data62 === "string"){
if(func2(data62) > 80){
const err176 = {instancePath:instancePath+"/deferred/" + i26+"/findingId",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err176];
}
else {
vErrors.push(err176);
}
errors++;
}
if(!pattern4.test(data62)){
const err177 = {instancePath:instancePath+"/deferred/" + i26+"/findingId",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err177];
}
else {
vErrors.push(err177);
}
errors++;
}
}
else {
const err178 = {instancePath:instancePath+"/deferred/" + i26+"/findingId",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err178];
}
else {
vErrors.push(err178);
}
errors++;
}
}
if(data61.reason !== undefined){
let data63 = data61.reason;
if(typeof data63 === "string"){
if(func2(data63) < 1){
const err179 = {instancePath:instancePath+"/deferred/" + i26+"/reason",schemaPath:"#/properties/deferred/items/properties/reason/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err179];
}
else {
vErrors.push(err179);
}
errors++;
}
}
else {
const err180 = {instancePath:instancePath+"/deferred/" + i26+"/reason",schemaPath:"#/properties/deferred/items/properties/reason/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err180];
}
else {
vErrors.push(err180);
}
errors++;
}
}
}
else {
const err181 = {instancePath:instancePath+"/deferred/" + i26,schemaPath:"#/properties/deferred/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err181];
}
else {
vErrors.push(err181);
}
errors++;
}
}
}
else {
const err182 = {instancePath:instancePath+"/deferred",schemaPath:"#/properties/deferred/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err182];
}
else {
vErrors.push(err182);
}
errors++;
}
}
}
else {
const err183 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err183];
}
else {
vErrors.push(err183);
}
errors++;
}
validate35.errors = vErrors;
return errors === 0;
}
validate35.evaluated = {"props":true,"dynamicProps":false,"dynamicItems":false};

