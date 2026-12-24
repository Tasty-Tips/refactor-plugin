// Generated from schemas/audit-state.schema.json by scripts/dev/generate-validators.mjs. Do not edit.
"use strict";
export const validate = validate22;
export default validate22;
const schema45 = {"$schema":"https://json-schema.org/draft/2020-12/schema","$id":"audit-state.schema.json","title":"Audit state","description":"The one record of where an audit stands. Written only by the plugin's CLI; every stage transition is checked against it.","type":"object","additionalProperties":false,"required":["schemaVersion","seal","auditId","pluginVersion","configHash","repository","scope","stage","baseline","history","workPackages","activeWorkPackage"],"properties":{"schemaVersion":{"const":1},"seal":{"description":"SHA-256 of the rest of this document, written by the plugin's CLI on every save. A state whose seal does not match was changed by something else and is refused.","type":"string","pattern":"^[0-9a-f]{64}$"},"auditId":{"$ref":"#/$defs/id"},"pluginVersion":{"description":"The plugin version the audit runs on. A resume on another version is refused.","type":"string","pattern":"^\\d+\\.\\d+\\.\\d+$"},"configHash":{"description":"Hash of the project config's content when the audit started.","type":"string","pattern":"^[0-9a-f]{64}$"},"repository":{"type":"object","additionalProperties":false,"required":["baseCommit","branch"],"properties":{"baseCommit":{"$ref":"#/$defs/commit"},"branch":{"type":"string","minLength":1}}},"scope":{"description":"Paths the audit is limited to; empty for the whole repository.","type":"array","uniqueItems":true,"items":{"$ref":"#/$defs/repositoryPath"}},"stage":{"enum":["preflight","reconnaissance","discovery","review","consolidation","approval","implementation","verification","close","closed"]},"baseline":{"description":"The repository's checks as they stood before the audit.","type":"array","items":{"$ref":"#/$defs/check"}},"history":{"description":"Every stage transition, in order.","type":"array","items":{"type":"object","additionalProperties":false,"required":["from","to","at"],"properties":{"from":{"enum":["preflight","reconnaissance","discovery","review","consolidation","approval","implementation","verification","close","closed"]},"to":{"enum":["preflight","reconnaissance","discovery","review","consolidation","approval","implementation","verification","close","closed"]},"at":{"type":"string","minLength":1}}}},"analysis":{"description":"Present when this is an analysis (/refactor:analyze), not a whole audit: one method over the scope, discovery only. It goes from discovery straight to the close; nothing is reviewed, planned or changed.","type":"object","additionalProperties":false,"required":["method"],"properties":{"method":{"description":"The one method of the plugin's catalogue that is applied.","type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9._-]*$","maxLength":80}}},"selection":{"description":"The initiatives put forward for approval and the digest that names them.","type":"object","additionalProperties":false,"required":["initiatives","digest"],"properties":{"initiatives":{"type":"array","minItems":1,"uniqueItems":true,"items":{"$ref":"#/$defs/id"}},"digest":{"description":"The plan digest: the first 16 hex characters of a SHA-256.","type":"string","pattern":"^[0-9a-f]{16}$"}}},"declined":{"description":"Present when the plan was declined as a whole, by the operator (typed /refactor:drop plan <reason> at the approval gate) or by delegation: nothing is approved or implemented, and the audit goes from approval straight to the close.","type":"object","additionalProperties":false,"required":["reason","at"],"properties":{"reason":{"type":"string","minLength":3,"maxLength":500},"at":{"type":"string","minLength":1},"delegated":{"const":true}}},"workPackages":{"description":"Progress of the approved work packages.","type":"array","items":{"type":"object","additionalProperties":false,"required":["id","status"],"properties":{"id":{"$ref":"#/$defs/id"},"status":{"description":"dropped: given up by the operator (a typed /refactor:drop) or by delegation, or dependent on a work package that was.","enum":["active","implemented","verified","dropped"]},"startedAt":{"description":"When the work package was picked up: only an implementer's edits logged after it count as this package's.","type":"string","minLength":1},"checks":{"type":"array","items":{"$ref":"#/$defs/check"}},"diffHash":{"type":"string","pattern":"^[0-9a-f]{64}$"},"verificationFailures":{"type":"integer","minimum":0},"failedDiffHash":{"description":"The change that a verification or the checks failed; it is not checked again until revised.","type":"string","pattern":"^[0-9a-f]{64}$"},"failedBy":{"enum":["verification","checks"]},"commit":{"$ref":"#/$defs/commit"},"commitBody":{"description":"Text below the subject of the work package's commit, from the implementer's request.","type":"string","minLength":1,"maxLength":4000},"fileRequests":{"description":"How many of the implementer's requests to delete or move files the CLI has carried out for this work package.","type":"integer","minimum":0},"dropped":{"description":"Why the work package was given up, and when the CLI set it aside.","$ref":"#/$defs/decision"},"overruled":{"description":"The reason for committing a change its verifier failed.","$ref":"#/$defs/decision"},"checkFailures":{"description":"Autonomous audits: how often the repository's checks failed on this work package.","type":"integer","minimum":0},"retry":{"description":"Autonomous audits: the delegated decision to send the work package back after its n-th failure.","type":"object","additionalProperties":false,"required":["failure"],"properties":{"failure":{"type":"integer","minimum":1},"instructions":{"type":"string","minLength":1,"maxLength":2000}}}}}},"activeWorkPackage":{"anyOf":[{"$ref":"#/$defs/id"},{"type":"null"}]},"closing":{"description":"The checks run when the audit closes, compared with the baseline.","type":"array","items":{"$ref":"#/$defs/check"}},"delegated":{"description":"Every decision made by delegation in an autonomous audit, oldest first.","type":"array","items":{"type":"object","additionalProperties":false,"required":["kind","subject","by","reason","at"],"properties":{"kind":{"enum":["approve","leave-out","settle-conflict","decline","retry","overrule","drop"]},"subject":{"description":"The work package or conflict, or `plan`.","$ref":"#/$defs/id"},"by":{"description":"agent: the decision agent. rule: the plugin's CLI, by a fixed rule.","enum":["agent","rule"]},"reason":{"type":"string","minLength":1},"at":{"type":"string","minLength":1},"failure":{"description":"The failure of the work package it answers.","type":"integer","minimum":0},"followUps":{"type":"array","items":{"type":"string","minLength":1}}}}},"autonomous":{"description":"How an autonomous audit is kept from repeating itself: what was asked for how often under the grant in force, and why it stopped, if it did.","type":"object","additionalProperties":false,"required":["grantedAt","issued"],"properties":{"grantedAt":{"type":"string","minLength":1},"issued":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["key","count","at"],"properties":{"key":{"type":"string","minLength":1},"count":{"type":"integer","minimum":1},"at":{"type":"string","minLength":1}}}},"closingRuns":{"type":"integer","minimum":0},"giveUp":{"type":"object","additionalProperties":false,"required":["workPackageId","reason"],"properties":{"workPackageId":{"$ref":"#/$defs/id"},"reason":{"type":"string","minLength":1}}},"stopped":{"description":"Why the audit cannot go on without the operator.","type":"object","additionalProperties":false,"required":["code","reason","at"],"properties":{"code":{"enum":["audit-invalid","approval-void","stray-changes","agent-failed","no-plan-decision","step-refused","closing-checks-failed","blocked"]},"reason":{"type":"string","minLength":1},"at":{"type":"string","minLength":1}}}}}},"$defs":{"id":{"description":"An identifier: letters, digits, dot, dash, underscore; starts with a letter or digit.","type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9._-]*$","maxLength":80},"commit":{"description":"A full git commit id.","type":"string","pattern":"^[0-9a-f]{40}(?:[0-9a-f]{24})?$"},"repositoryPath":{"description":"A path relative to the repository root: forward slashes, no leading slash, tilde or drive letter, no '..' segment, no control characters.","type":"string","minLength":1,"pattern":"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},"check":{"type":"object","additionalProperties":false,"required":["kind","command","exitCode"],"properties":{"kind":{"enum":["impacted","full"]},"command":{"type":"string","minLength":1},"exitCode":{"description":"null when the command was not run.","type":["integer","null"]},"skipped":{"description":"Why the command was not run.","type":"string"}}},"decision":{"type":"object","additionalProperties":false,"required":["reason","at"],"properties":{"reason":{"type":"string","minLength":1,"maxLength":500},"at":{"type":"string","minLength":1},"delegated":{"description":"Present when it was decided by delegation, not by the operator.","const":true}}}}};
const schema46 = {"description":"An identifier: letters, digits, dot, dash, underscore; starts with a letter or digit.","type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9._-]*$","maxLength":80};
const schema47 = {"description":"A full git commit id.","type":"string","pattern":"^[0-9a-f]{40}(?:[0-9a-f]{24})?$"};
const schema48 = {"description":"A path relative to the repository root: forward slashes, no leading slash, tilde or drive letter, no '..' segment, no control characters.","type":"string","minLength":1,"pattern":"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"};
const schema49 = {"type":"object","additionalProperties":false,"required":["kind","command","exitCode"],"properties":{"kind":{"enum":["impacted","full"]},"command":{"type":"string","minLength":1},"exitCode":{"description":"null when the command was not run.","type":["integer","null"]},"skipped":{"description":"Why the command was not run.","type":"string"}}};
const schema54 = {"type":"object","additionalProperties":false,"required":["reason","at"],"properties":{"reason":{"type":"string","minLength":1,"maxLength":500},"at":{"type":"string","minLength":1},"delegated":{"description":"Present when it was decided by delegation, not by the operator.","const":true}}};
const func1 = Object.prototype.hasOwnProperty;
import func2 from "./runtime/ucs2length.mjs";
import func0 from "./runtime/equal.mjs";
const pattern6 = new RegExp("^[0-9a-f]{64}$", "u");
const pattern4 = new RegExp("^[A-Za-z0-9][A-Za-z0-9._-]*$", "u");
const pattern20 = new RegExp("^\\d+\\.\\d+\\.\\d+$", "u");
const pattern9 = new RegExp("^[0-9a-f]{40}(?:[0-9a-f]{24})?$", "u");
const pattern16 = new RegExp("^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$", "u");
const pattern5 = new RegExp("^[0-9a-f]{16}$", "u");

function validate22(data, {instancePath="", parentData, parentDataProperty, rootData=data, dynamicAnchors={}}={}){
/*# sourceURL="audit-state.schema.json" */;
let vErrors = null;
let errors = 0;
const evaluated0 = validate22.evaluated;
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
if(data.seal === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "seal"},message:"must have required property '"+"seal"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
if(data.auditId === undefined){
const err2 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "auditId"},message:"must have required property '"+"auditId"+"'"};
if(vErrors === null){
vErrors = [err2];
}
else {
vErrors.push(err2);
}
errors++;
}
if(data.pluginVersion === undefined){
const err3 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "pluginVersion"},message:"must have required property '"+"pluginVersion"+"'"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
if(data.configHash === undefined){
const err4 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "configHash"},message:"must have required property '"+"configHash"+"'"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
if(data.repository === undefined){
const err5 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "repository"},message:"must have required property '"+"repository"+"'"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
if(data.scope === undefined){
const err6 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "scope"},message:"must have required property '"+"scope"+"'"};
if(vErrors === null){
vErrors = [err6];
}
else {
vErrors.push(err6);
}
errors++;
}
if(data.stage === undefined){
const err7 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "stage"},message:"must have required property '"+"stage"+"'"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
if(data.baseline === undefined){
const err8 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "baseline"},message:"must have required property '"+"baseline"+"'"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
if(data.history === undefined){
const err9 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "history"},message:"must have required property '"+"history"+"'"};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
if(data.workPackages === undefined){
const err10 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "workPackages"},message:"must have required property '"+"workPackages"+"'"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
if(data.activeWorkPackage === undefined){
const err11 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "activeWorkPackage"},message:"must have required property '"+"activeWorkPackage"+"'"};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
for(const key0 in data){
if(!(func1.call(schema45.properties, key0))){
const err12 = {instancePath,schemaPath:"#/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key0},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
}
if(data.schemaVersion !== undefined){
if(1 !== data.schemaVersion){
const err13 = {instancePath:instancePath+"/schemaVersion",schemaPath:"#/properties/schemaVersion/const",keyword:"const",params:{allowedValue: 1},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
}
if(data.seal !== undefined){
let data1 = data.seal;
if(typeof data1 === "string"){
if(!pattern6.test(data1)){
const err14 = {instancePath:instancePath+"/seal",schemaPath:"#/properties/seal/pattern",keyword:"pattern",params:{pattern: "^[0-9a-f]{64}$"},message:"must match pattern \""+"^[0-9a-f]{64}$"+"\""};
if(vErrors === null){
vErrors = [err14];
}
else {
vErrors.push(err14);
}
errors++;
}
}
else {
const err15 = {instancePath:instancePath+"/seal",schemaPath:"#/properties/seal/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
if(data.auditId !== undefined){
let data2 = data.auditId;
if(typeof data2 === "string"){
if(func2(data2) > 80){
const err16 = {instancePath:instancePath+"/auditId",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
}
if(!pattern4.test(data2)){
const err17 = {instancePath:instancePath+"/auditId",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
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
const err18 = {instancePath:instancePath+"/auditId",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
}
if(data.pluginVersion !== undefined){
let data3 = data.pluginVersion;
if(typeof data3 === "string"){
if(!pattern20.test(data3)){
const err19 = {instancePath:instancePath+"/pluginVersion",schemaPath:"#/properties/pluginVersion/pattern",keyword:"pattern",params:{pattern: "^\\d+\\.\\d+\\.\\d+$"},message:"must match pattern \""+"^\\d+\\.\\d+\\.\\d+$"+"\""};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
}
else {
const err20 = {instancePath:instancePath+"/pluginVersion",schemaPath:"#/properties/pluginVersion/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
if(data.configHash !== undefined){
let data4 = data.configHash;
if(typeof data4 === "string"){
if(!pattern6.test(data4)){
const err21 = {instancePath:instancePath+"/configHash",schemaPath:"#/properties/configHash/pattern",keyword:"pattern",params:{pattern: "^[0-9a-f]{64}$"},message:"must match pattern \""+"^[0-9a-f]{64}$"+"\""};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
}
else {
const err22 = {instancePath:instancePath+"/configHash",schemaPath:"#/properties/configHash/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
if(data.repository !== undefined){
let data5 = data.repository;
if(data5 && typeof data5 == "object" && !Array.isArray(data5)){
if(data5.baseCommit === undefined){
const err23 = {instancePath:instancePath+"/repository",schemaPath:"#/properties/repository/required",keyword:"required",params:{missingProperty: "baseCommit"},message:"must have required property '"+"baseCommit"+"'"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
if(data5.branch === undefined){
const err24 = {instancePath:instancePath+"/repository",schemaPath:"#/properties/repository/required",keyword:"required",params:{missingProperty: "branch"},message:"must have required property '"+"branch"+"'"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
for(const key1 in data5){
if(!((key1 === "baseCommit") || (key1 === "branch"))){
const err25 = {instancePath:instancePath+"/repository",schemaPath:"#/properties/repository/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
if(data5.baseCommit !== undefined){
let data6 = data5.baseCommit;
if(typeof data6 === "string"){
if(!pattern9.test(data6)){
const err26 = {instancePath:instancePath+"/repository/baseCommit",schemaPath:"#/$defs/commit/pattern",keyword:"pattern",params:{pattern: "^[0-9a-f]{40}(?:[0-9a-f]{24})?$"},message:"must match pattern \""+"^[0-9a-f]{40}(?:[0-9a-f]{24})?$"+"\""};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
else {
const err27 = {instancePath:instancePath+"/repository/baseCommit",schemaPath:"#/$defs/commit/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
if(data5.branch !== undefined){
let data7 = data5.branch;
if(typeof data7 === "string"){
if(func2(data7) < 1){
const err28 = {instancePath:instancePath+"/repository/branch",schemaPath:"#/properties/repository/properties/branch/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
}
else {
const err29 = {instancePath:instancePath+"/repository/branch",schemaPath:"#/properties/repository/properties/branch/type",keyword:"type",params:{type: "string"},message:"must be string"};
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
else {
const err30 = {instancePath:instancePath+"/repository",schemaPath:"#/properties/repository/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
if(data.scope !== undefined){
let data8 = data.scope;
if(Array.isArray(data8)){
const len0 = data8.length;
for(let i0=0; i0<len0; i0++){
let data9 = data8[i0];
if(typeof data9 === "string"){
if(func2(data9) < 1){
const err31 = {instancePath:instancePath+"/scope/" + i0,schemaPath:"#/$defs/repositoryPath/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
}
if(!pattern16.test(data9)){
const err32 = {instancePath:instancePath+"/scope/" + i0,schemaPath:"#/$defs/repositoryPath/pattern",keyword:"pattern",params:{pattern: "^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},message:"must match pattern \""+"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"+"\""};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
}
else {
const err33 = {instancePath:instancePath+"/scope/" + i0,schemaPath:"#/$defs/repositoryPath/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
}
let i1 = data8.length;
let j0;
if(i1 > 1){
outer0:
for(;i1--;){
for(j0 = i1; j0--;){
if(func0(data8[i1], data8[j0])){
const err34 = {instancePath:instancePath+"/scope",schemaPath:"#/properties/scope/uniqueItems",keyword:"uniqueItems",params:{i: i1, j: j0},message:"must NOT have duplicate items (items ## "+j0+" and "+i1+" are identical)"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
break outer0;
}
}
}
}
}
else {
const err35 = {instancePath:instancePath+"/scope",schemaPath:"#/properties/scope/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
if(data.stage !== undefined){
let data10 = data.stage;
if(!((((((((((data10 === "preflight") || (data10 === "reconnaissance")) || (data10 === "discovery")) || (data10 === "review")) || (data10 === "consolidation")) || (data10 === "approval")) || (data10 === "implementation")) || (data10 === "verification")) || (data10 === "close")) || (data10 === "closed"))){
const err36 = {instancePath:instancePath+"/stage",schemaPath:"#/properties/stage/enum",keyword:"enum",params:{allowedValues: schema45.properties.stage.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
}
if(data.baseline !== undefined){
let data11 = data.baseline;
if(Array.isArray(data11)){
const len1 = data11.length;
for(let i2=0; i2<len1; i2++){
let data12 = data11[i2];
if(data12 && typeof data12 == "object" && !Array.isArray(data12)){
if(data12.kind === undefined){
const err37 = {instancePath:instancePath+"/baseline/" + i2,schemaPath:"#/$defs/check/required",keyword:"required",params:{missingProperty: "kind"},message:"must have required property '"+"kind"+"'"};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
if(data12.command === undefined){
const err38 = {instancePath:instancePath+"/baseline/" + i2,schemaPath:"#/$defs/check/required",keyword:"required",params:{missingProperty: "command"},message:"must have required property '"+"command"+"'"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
if(data12.exitCode === undefined){
const err39 = {instancePath:instancePath+"/baseline/" + i2,schemaPath:"#/$defs/check/required",keyword:"required",params:{missingProperty: "exitCode"},message:"must have required property '"+"exitCode"+"'"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
for(const key2 in data12){
if(!((((key2 === "kind") || (key2 === "command")) || (key2 === "exitCode")) || (key2 === "skipped"))){
const err40 = {instancePath:instancePath+"/baseline/" + i2,schemaPath:"#/$defs/check/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
if(data12.kind !== undefined){
let data13 = data12.kind;
if(!((data13 === "impacted") || (data13 === "full"))){
const err41 = {instancePath:instancePath+"/baseline/" + i2+"/kind",schemaPath:"#/$defs/check/properties/kind/enum",keyword:"enum",params:{allowedValues: schema49.properties.kind.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
if(data12.command !== undefined){
let data14 = data12.command;
if(typeof data14 === "string"){
if(func2(data14) < 1){
const err42 = {instancePath:instancePath+"/baseline/" + i2+"/command",schemaPath:"#/$defs/check/properties/command/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
}
}
else {
const err43 = {instancePath:instancePath+"/baseline/" + i2+"/command",schemaPath:"#/$defs/check/properties/command/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
if(data12.exitCode !== undefined){
let data15 = data12.exitCode;
if((!(((typeof data15 == "number") && (!(data15 % 1) && !isNaN(data15))) && (isFinite(data15)))) && (data15 !== null)){
const err44 = {instancePath:instancePath+"/baseline/" + i2+"/exitCode",schemaPath:"#/$defs/check/properties/exitCode/type",keyword:"type",params:{type: schema49.properties.exitCode.type},message:"must be integer,null"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
}
if(data12.skipped !== undefined){
if(typeof data12.skipped !== "string"){
const err45 = {instancePath:instancePath+"/baseline/" + i2+"/skipped",schemaPath:"#/$defs/check/properties/skipped/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err45];
}
else {
vErrors.push(err45);
}
errors++;
}
}
}
else {
const err46 = {instancePath:instancePath+"/baseline/" + i2,schemaPath:"#/$defs/check/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
}
else {
const err47 = {instancePath:instancePath+"/baseline",schemaPath:"#/properties/baseline/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
}
}
if(data.history !== undefined){
let data17 = data.history;
if(Array.isArray(data17)){
const len2 = data17.length;
for(let i3=0; i3<len2; i3++){
let data18 = data17[i3];
if(data18 && typeof data18 == "object" && !Array.isArray(data18)){
if(data18.from === undefined){
const err48 = {instancePath:instancePath+"/history/" + i3,schemaPath:"#/properties/history/items/required",keyword:"required",params:{missingProperty: "from"},message:"must have required property '"+"from"+"'"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
if(data18.to === undefined){
const err49 = {instancePath:instancePath+"/history/" + i3,schemaPath:"#/properties/history/items/required",keyword:"required",params:{missingProperty: "to"},message:"must have required property '"+"to"+"'"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
if(data18.at === undefined){
const err50 = {instancePath:instancePath+"/history/" + i3,schemaPath:"#/properties/history/items/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
for(const key3 in data18){
if(!(((key3 === "from") || (key3 === "to")) || (key3 === "at"))){
const err51 = {instancePath:instancePath+"/history/" + i3,schemaPath:"#/properties/history/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key3},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
}
if(data18.from !== undefined){
let data19 = data18.from;
if(!((((((((((data19 === "preflight") || (data19 === "reconnaissance")) || (data19 === "discovery")) || (data19 === "review")) || (data19 === "consolidation")) || (data19 === "approval")) || (data19 === "implementation")) || (data19 === "verification")) || (data19 === "close")) || (data19 === "closed"))){
const err52 = {instancePath:instancePath+"/history/" + i3+"/from",schemaPath:"#/properties/history/items/properties/from/enum",keyword:"enum",params:{allowedValues: schema45.properties.history.items.properties.from.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
}
if(data18.to !== undefined){
let data20 = data18.to;
if(!((((((((((data20 === "preflight") || (data20 === "reconnaissance")) || (data20 === "discovery")) || (data20 === "review")) || (data20 === "consolidation")) || (data20 === "approval")) || (data20 === "implementation")) || (data20 === "verification")) || (data20 === "close")) || (data20 === "closed"))){
const err53 = {instancePath:instancePath+"/history/" + i3+"/to",schemaPath:"#/properties/history/items/properties/to/enum",keyword:"enum",params:{allowedValues: schema45.properties.history.items.properties.to.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err53];
}
else {
vErrors.push(err53);
}
errors++;
}
}
if(data18.at !== undefined){
let data21 = data18.at;
if(typeof data21 === "string"){
if(func2(data21) < 1){
const err54 = {instancePath:instancePath+"/history/" + i3+"/at",schemaPath:"#/properties/history/items/properties/at/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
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
const err55 = {instancePath:instancePath+"/history/" + i3+"/at",schemaPath:"#/properties/history/items/properties/at/type",keyword:"type",params:{type: "string"},message:"must be string"};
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
const err56 = {instancePath:instancePath+"/history/" + i3,schemaPath:"#/properties/history/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
}
}
else {
const err57 = {instancePath:instancePath+"/history",schemaPath:"#/properties/history/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
}
if(data.analysis !== undefined){
let data22 = data.analysis;
if(data22 && typeof data22 == "object" && !Array.isArray(data22)){
if(data22.method === undefined){
const err58 = {instancePath:instancePath+"/analysis",schemaPath:"#/properties/analysis/required",keyword:"required",params:{missingProperty: "method"},message:"must have required property '"+"method"+"'"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
for(const key4 in data22){
if(!(key4 === "method")){
const err59 = {instancePath:instancePath+"/analysis",schemaPath:"#/properties/analysis/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key4},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err59];
}
else {
vErrors.push(err59);
}
errors++;
}
}
if(data22.method !== undefined){
let data23 = data22.method;
if(typeof data23 === "string"){
if(func2(data23) > 80){
const err60 = {instancePath:instancePath+"/analysis/method",schemaPath:"#/properties/analysis/properties/method/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err60];
}
else {
vErrors.push(err60);
}
errors++;
}
if(!pattern4.test(data23)){
const err61 = {instancePath:instancePath+"/analysis/method",schemaPath:"#/properties/analysis/properties/method/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
}
else {
const err62 = {instancePath:instancePath+"/analysis/method",schemaPath:"#/properties/analysis/properties/method/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
}
}
else {
const err63 = {instancePath:instancePath+"/analysis",schemaPath:"#/properties/analysis/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
}
if(data.selection !== undefined){
let data24 = data.selection;
if(data24 && typeof data24 == "object" && !Array.isArray(data24)){
if(data24.initiatives === undefined){
const err64 = {instancePath:instancePath+"/selection",schemaPath:"#/properties/selection/required",keyword:"required",params:{missingProperty: "initiatives"},message:"must have required property '"+"initiatives"+"'"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
if(data24.digest === undefined){
const err65 = {instancePath:instancePath+"/selection",schemaPath:"#/properties/selection/required",keyword:"required",params:{missingProperty: "digest"},message:"must have required property '"+"digest"+"'"};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
for(const key5 in data24){
if(!((key5 === "initiatives") || (key5 === "digest"))){
const err66 = {instancePath:instancePath+"/selection",schemaPath:"#/properties/selection/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key5},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
}
if(data24.initiatives !== undefined){
let data25 = data24.initiatives;
if(Array.isArray(data25)){
if(data25.length < 1){
const err67 = {instancePath:instancePath+"/selection/initiatives",schemaPath:"#/properties/selection/properties/initiatives/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
const len3 = data25.length;
for(let i4=0; i4<len3; i4++){
let data26 = data25[i4];
if(typeof data26 === "string"){
if(func2(data26) > 80){
const err68 = {instancePath:instancePath+"/selection/initiatives/" + i4,schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err68];
}
else {
vErrors.push(err68);
}
errors++;
}
if(!pattern4.test(data26)){
const err69 = {instancePath:instancePath+"/selection/initiatives/" + i4,schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
}
else {
const err70 = {instancePath:instancePath+"/selection/initiatives/" + i4,schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
}
let i5 = data25.length;
let j1;
if(i5 > 1){
outer1:
for(;i5--;){
for(j1 = i5; j1--;){
if(func0(data25[i5], data25[j1])){
const err71 = {instancePath:instancePath+"/selection/initiatives",schemaPath:"#/properties/selection/properties/initiatives/uniqueItems",keyword:"uniqueItems",params:{i: i5, j: j1},message:"must NOT have duplicate items (items ## "+j1+" and "+i5+" are identical)"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
break outer1;
}
}
}
}
}
else {
const err72 = {instancePath:instancePath+"/selection/initiatives",schemaPath:"#/properties/selection/properties/initiatives/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
}
if(data24.digest !== undefined){
let data27 = data24.digest;
if(typeof data27 === "string"){
if(!pattern5.test(data27)){
const err73 = {instancePath:instancePath+"/selection/digest",schemaPath:"#/properties/selection/properties/digest/pattern",keyword:"pattern",params:{pattern: "^[0-9a-f]{16}$"},message:"must match pattern \""+"^[0-9a-f]{16}$"+"\""};
if(vErrors === null){
vErrors = [err73];
}
else {
vErrors.push(err73);
}
errors++;
}
}
else {
const err74 = {instancePath:instancePath+"/selection/digest",schemaPath:"#/properties/selection/properties/digest/type",keyword:"type",params:{type: "string"},message:"must be string"};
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
const err75 = {instancePath:instancePath+"/selection",schemaPath:"#/properties/selection/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err75];
}
else {
vErrors.push(err75);
}
errors++;
}
}
if(data.declined !== undefined){
let data28 = data.declined;
if(data28 && typeof data28 == "object" && !Array.isArray(data28)){
if(data28.reason === undefined){
const err76 = {instancePath:instancePath+"/declined",schemaPath:"#/properties/declined/required",keyword:"required",params:{missingProperty: "reason"},message:"must have required property '"+"reason"+"'"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
if(data28.at === undefined){
const err77 = {instancePath:instancePath+"/declined",schemaPath:"#/properties/declined/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
}
for(const key6 in data28){
if(!(((key6 === "reason") || (key6 === "at")) || (key6 === "delegated"))){
const err78 = {instancePath:instancePath+"/declined",schemaPath:"#/properties/declined/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key6},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err78];
}
else {
vErrors.push(err78);
}
errors++;
}
}
if(data28.reason !== undefined){
let data29 = data28.reason;
if(typeof data29 === "string"){
if(func2(data29) > 500){
const err79 = {instancePath:instancePath+"/declined/reason",schemaPath:"#/properties/declined/properties/reason/maxLength",keyword:"maxLength",params:{limit: 500},message:"must NOT have more than 500 characters"};
if(vErrors === null){
vErrors = [err79];
}
else {
vErrors.push(err79);
}
errors++;
}
if(func2(data29) < 3){
const err80 = {instancePath:instancePath+"/declined/reason",schemaPath:"#/properties/declined/properties/reason/minLength",keyword:"minLength",params:{limit: 3},message:"must NOT have fewer than 3 characters"};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
}
else {
const err81 = {instancePath:instancePath+"/declined/reason",schemaPath:"#/properties/declined/properties/reason/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
}
}
if(data28.at !== undefined){
let data30 = data28.at;
if(typeof data30 === "string"){
if(func2(data30) < 1){
const err82 = {instancePath:instancePath+"/declined/at",schemaPath:"#/properties/declined/properties/at/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
}
else {
const err83 = {instancePath:instancePath+"/declined/at",schemaPath:"#/properties/declined/properties/at/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
}
if(data28.delegated !== undefined){
if(true !== data28.delegated){
const err84 = {instancePath:instancePath+"/declined/delegated",schemaPath:"#/properties/declined/properties/delegated/const",keyword:"const",params:{allowedValue: true},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
}
}
else {
const err85 = {instancePath:instancePath+"/declined",schemaPath:"#/properties/declined/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
}
}
if(data.workPackages !== undefined){
let data32 = data.workPackages;
if(Array.isArray(data32)){
const len4 = data32.length;
for(let i6=0; i6<len4; i6++){
let data33 = data32[i6];
if(data33 && typeof data33 == "object" && !Array.isArray(data33)){
if(data33.id === undefined){
const err86 = {instancePath:instancePath+"/workPackages/" + i6,schemaPath:"#/properties/workPackages/items/required",keyword:"required",params:{missingProperty: "id"},message:"must have required property '"+"id"+"'"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
}
if(data33.status === undefined){
const err87 = {instancePath:instancePath+"/workPackages/" + i6,schemaPath:"#/properties/workPackages/items/required",keyword:"required",params:{missingProperty: "status"},message:"must have required property '"+"status"+"'"};
if(vErrors === null){
vErrors = [err87];
}
else {
vErrors.push(err87);
}
errors++;
}
for(const key7 in data33){
if(!(func1.call(schema45.properties.workPackages.items.properties, key7))){
const err88 = {instancePath:instancePath+"/workPackages/" + i6,schemaPath:"#/properties/workPackages/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key7},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
}
if(data33.id !== undefined){
let data34 = data33.id;
if(typeof data34 === "string"){
if(func2(data34) > 80){
const err89 = {instancePath:instancePath+"/workPackages/" + i6+"/id",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err89];
}
else {
vErrors.push(err89);
}
errors++;
}
if(!pattern4.test(data34)){
const err90 = {instancePath:instancePath+"/workPackages/" + i6+"/id",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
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
const err91 = {instancePath:instancePath+"/workPackages/" + i6+"/id",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err91];
}
else {
vErrors.push(err91);
}
errors++;
}
}
if(data33.status !== undefined){
let data35 = data33.status;
if(!((((data35 === "active") || (data35 === "implemented")) || (data35 === "verified")) || (data35 === "dropped"))){
const err92 = {instancePath:instancePath+"/workPackages/" + i6+"/status",schemaPath:"#/properties/workPackages/items/properties/status/enum",keyword:"enum",params:{allowedValues: schema45.properties.workPackages.items.properties.status.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err92];
}
else {
vErrors.push(err92);
}
errors++;
}
}
if(data33.startedAt !== undefined){
let data36 = data33.startedAt;
if(typeof data36 === "string"){
if(func2(data36) < 1){
const err93 = {instancePath:instancePath+"/workPackages/" + i6+"/startedAt",schemaPath:"#/properties/workPackages/items/properties/startedAt/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err93];
}
else {
vErrors.push(err93);
}
errors++;
}
}
else {
const err94 = {instancePath:instancePath+"/workPackages/" + i6+"/startedAt",schemaPath:"#/properties/workPackages/items/properties/startedAt/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err94];
}
else {
vErrors.push(err94);
}
errors++;
}
}
if(data33.checks !== undefined){
let data37 = data33.checks;
if(Array.isArray(data37)){
const len5 = data37.length;
for(let i7=0; i7<len5; i7++){
let data38 = data37[i7];
if(data38 && typeof data38 == "object" && !Array.isArray(data38)){
if(data38.kind === undefined){
const err95 = {instancePath:instancePath+"/workPackages/" + i6+"/checks/" + i7,schemaPath:"#/$defs/check/required",keyword:"required",params:{missingProperty: "kind"},message:"must have required property '"+"kind"+"'"};
if(vErrors === null){
vErrors = [err95];
}
else {
vErrors.push(err95);
}
errors++;
}
if(data38.command === undefined){
const err96 = {instancePath:instancePath+"/workPackages/" + i6+"/checks/" + i7,schemaPath:"#/$defs/check/required",keyword:"required",params:{missingProperty: "command"},message:"must have required property '"+"command"+"'"};
if(vErrors === null){
vErrors = [err96];
}
else {
vErrors.push(err96);
}
errors++;
}
if(data38.exitCode === undefined){
const err97 = {instancePath:instancePath+"/workPackages/" + i6+"/checks/" + i7,schemaPath:"#/$defs/check/required",keyword:"required",params:{missingProperty: "exitCode"},message:"must have required property '"+"exitCode"+"'"};
if(vErrors === null){
vErrors = [err97];
}
else {
vErrors.push(err97);
}
errors++;
}
for(const key8 in data38){
if(!((((key8 === "kind") || (key8 === "command")) || (key8 === "exitCode")) || (key8 === "skipped"))){
const err98 = {instancePath:instancePath+"/workPackages/" + i6+"/checks/" + i7,schemaPath:"#/$defs/check/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key8},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err98];
}
else {
vErrors.push(err98);
}
errors++;
}
}
if(data38.kind !== undefined){
let data39 = data38.kind;
if(!((data39 === "impacted") || (data39 === "full"))){
const err99 = {instancePath:instancePath+"/workPackages/" + i6+"/checks/" + i7+"/kind",schemaPath:"#/$defs/check/properties/kind/enum",keyword:"enum",params:{allowedValues: schema49.properties.kind.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err99];
}
else {
vErrors.push(err99);
}
errors++;
}
}
if(data38.command !== undefined){
let data40 = data38.command;
if(typeof data40 === "string"){
if(func2(data40) < 1){
const err100 = {instancePath:instancePath+"/workPackages/" + i6+"/checks/" + i7+"/command",schemaPath:"#/$defs/check/properties/command/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err100];
}
else {
vErrors.push(err100);
}
errors++;
}
}
else {
const err101 = {instancePath:instancePath+"/workPackages/" + i6+"/checks/" + i7+"/command",schemaPath:"#/$defs/check/properties/command/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err101];
}
else {
vErrors.push(err101);
}
errors++;
}
}
if(data38.exitCode !== undefined){
let data41 = data38.exitCode;
if((!(((typeof data41 == "number") && (!(data41 % 1) && !isNaN(data41))) && (isFinite(data41)))) && (data41 !== null)){
const err102 = {instancePath:instancePath+"/workPackages/" + i6+"/checks/" + i7+"/exitCode",schemaPath:"#/$defs/check/properties/exitCode/type",keyword:"type",params:{type: schema49.properties.exitCode.type},message:"must be integer,null"};
if(vErrors === null){
vErrors = [err102];
}
else {
vErrors.push(err102);
}
errors++;
}
}
if(data38.skipped !== undefined){
if(typeof data38.skipped !== "string"){
const err103 = {instancePath:instancePath+"/workPackages/" + i6+"/checks/" + i7+"/skipped",schemaPath:"#/$defs/check/properties/skipped/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err103];
}
else {
vErrors.push(err103);
}
errors++;
}
}
}
else {
const err104 = {instancePath:instancePath+"/workPackages/" + i6+"/checks/" + i7,schemaPath:"#/$defs/check/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err104];
}
else {
vErrors.push(err104);
}
errors++;
}
}
}
else {
const err105 = {instancePath:instancePath+"/workPackages/" + i6+"/checks",schemaPath:"#/properties/workPackages/items/properties/checks/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err105];
}
else {
vErrors.push(err105);
}
errors++;
}
}
if(data33.diffHash !== undefined){
let data43 = data33.diffHash;
if(typeof data43 === "string"){
if(!pattern6.test(data43)){
const err106 = {instancePath:instancePath+"/workPackages/" + i6+"/diffHash",schemaPath:"#/properties/workPackages/items/properties/diffHash/pattern",keyword:"pattern",params:{pattern: "^[0-9a-f]{64}$"},message:"must match pattern \""+"^[0-9a-f]{64}$"+"\""};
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
const err107 = {instancePath:instancePath+"/workPackages/" + i6+"/diffHash",schemaPath:"#/properties/workPackages/items/properties/diffHash/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err107];
}
else {
vErrors.push(err107);
}
errors++;
}
}
if(data33.verificationFailures !== undefined){
let data44 = data33.verificationFailures;
if(!(((typeof data44 == "number") && (!(data44 % 1) && !isNaN(data44))) && (isFinite(data44)))){
const err108 = {instancePath:instancePath+"/workPackages/" + i6+"/verificationFailures",schemaPath:"#/properties/workPackages/items/properties/verificationFailures/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err108];
}
else {
vErrors.push(err108);
}
errors++;
}
if((typeof data44 == "number") && (isFinite(data44))){
if(data44 < 0 || isNaN(data44)){
const err109 = {instancePath:instancePath+"/workPackages/" + i6+"/verificationFailures",schemaPath:"#/properties/workPackages/items/properties/verificationFailures/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"};
if(vErrors === null){
vErrors = [err109];
}
else {
vErrors.push(err109);
}
errors++;
}
}
}
if(data33.failedDiffHash !== undefined){
let data45 = data33.failedDiffHash;
if(typeof data45 === "string"){
if(!pattern6.test(data45)){
const err110 = {instancePath:instancePath+"/workPackages/" + i6+"/failedDiffHash",schemaPath:"#/properties/workPackages/items/properties/failedDiffHash/pattern",keyword:"pattern",params:{pattern: "^[0-9a-f]{64}$"},message:"must match pattern \""+"^[0-9a-f]{64}$"+"\""};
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
const err111 = {instancePath:instancePath+"/workPackages/" + i6+"/failedDiffHash",schemaPath:"#/properties/workPackages/items/properties/failedDiffHash/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err111];
}
else {
vErrors.push(err111);
}
errors++;
}
}
if(data33.failedBy !== undefined){
let data46 = data33.failedBy;
if(!((data46 === "verification") || (data46 === "checks"))){
const err112 = {instancePath:instancePath+"/workPackages/" + i6+"/failedBy",schemaPath:"#/properties/workPackages/items/properties/failedBy/enum",keyword:"enum",params:{allowedValues: schema45.properties.workPackages.items.properties.failedBy.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err112];
}
else {
vErrors.push(err112);
}
errors++;
}
}
if(data33.commit !== undefined){
let data47 = data33.commit;
if(typeof data47 === "string"){
if(!pattern9.test(data47)){
const err113 = {instancePath:instancePath+"/workPackages/" + i6+"/commit",schemaPath:"#/$defs/commit/pattern",keyword:"pattern",params:{pattern: "^[0-9a-f]{40}(?:[0-9a-f]{24})?$"},message:"must match pattern \""+"^[0-9a-f]{40}(?:[0-9a-f]{24})?$"+"\""};
if(vErrors === null){
vErrors = [err113];
}
else {
vErrors.push(err113);
}
errors++;
}
}
else {
const err114 = {instancePath:instancePath+"/workPackages/" + i6+"/commit",schemaPath:"#/$defs/commit/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err114];
}
else {
vErrors.push(err114);
}
errors++;
}
}
if(data33.commitBody !== undefined){
let data48 = data33.commitBody;
if(typeof data48 === "string"){
if(func2(data48) > 4000){
const err115 = {instancePath:instancePath+"/workPackages/" + i6+"/commitBody",schemaPath:"#/properties/workPackages/items/properties/commitBody/maxLength",keyword:"maxLength",params:{limit: 4000},message:"must NOT have more than 4000 characters"};
if(vErrors === null){
vErrors = [err115];
}
else {
vErrors.push(err115);
}
errors++;
}
if(func2(data48) < 1){
const err116 = {instancePath:instancePath+"/workPackages/" + i6+"/commitBody",schemaPath:"#/properties/workPackages/items/properties/commitBody/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err116];
}
else {
vErrors.push(err116);
}
errors++;
}
}
else {
const err117 = {instancePath:instancePath+"/workPackages/" + i6+"/commitBody",schemaPath:"#/properties/workPackages/items/properties/commitBody/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err117];
}
else {
vErrors.push(err117);
}
errors++;
}
}
if(data33.fileRequests !== undefined){
let data49 = data33.fileRequests;
if(!(((typeof data49 == "number") && (!(data49 % 1) && !isNaN(data49))) && (isFinite(data49)))){
const err118 = {instancePath:instancePath+"/workPackages/" + i6+"/fileRequests",schemaPath:"#/properties/workPackages/items/properties/fileRequests/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err118];
}
else {
vErrors.push(err118);
}
errors++;
}
if((typeof data49 == "number") && (isFinite(data49))){
if(data49 < 0 || isNaN(data49)){
const err119 = {instancePath:instancePath+"/workPackages/" + i6+"/fileRequests",schemaPath:"#/properties/workPackages/items/properties/fileRequests/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"};
if(vErrors === null){
vErrors = [err119];
}
else {
vErrors.push(err119);
}
errors++;
}
}
}
if(data33.dropped !== undefined){
let data50 = data33.dropped;
if(data50 && typeof data50 == "object" && !Array.isArray(data50)){
if(data50.reason === undefined){
const err120 = {instancePath:instancePath+"/workPackages/" + i6+"/dropped",schemaPath:"#/$defs/decision/required",keyword:"required",params:{missingProperty: "reason"},message:"must have required property '"+"reason"+"'"};
if(vErrors === null){
vErrors = [err120];
}
else {
vErrors.push(err120);
}
errors++;
}
if(data50.at === undefined){
const err121 = {instancePath:instancePath+"/workPackages/" + i6+"/dropped",schemaPath:"#/$defs/decision/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err121];
}
else {
vErrors.push(err121);
}
errors++;
}
for(const key9 in data50){
if(!(((key9 === "reason") || (key9 === "at")) || (key9 === "delegated"))){
const err122 = {instancePath:instancePath+"/workPackages/" + i6+"/dropped",schemaPath:"#/$defs/decision/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key9},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err122];
}
else {
vErrors.push(err122);
}
errors++;
}
}
if(data50.reason !== undefined){
let data51 = data50.reason;
if(typeof data51 === "string"){
if(func2(data51) > 500){
const err123 = {instancePath:instancePath+"/workPackages/" + i6+"/dropped/reason",schemaPath:"#/$defs/decision/properties/reason/maxLength",keyword:"maxLength",params:{limit: 500},message:"must NOT have more than 500 characters"};
if(vErrors === null){
vErrors = [err123];
}
else {
vErrors.push(err123);
}
errors++;
}
if(func2(data51) < 1){
const err124 = {instancePath:instancePath+"/workPackages/" + i6+"/dropped/reason",schemaPath:"#/$defs/decision/properties/reason/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err124];
}
else {
vErrors.push(err124);
}
errors++;
}
}
else {
const err125 = {instancePath:instancePath+"/workPackages/" + i6+"/dropped/reason",schemaPath:"#/$defs/decision/properties/reason/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err125];
}
else {
vErrors.push(err125);
}
errors++;
}
}
if(data50.at !== undefined){
let data52 = data50.at;
if(typeof data52 === "string"){
if(func2(data52) < 1){
const err126 = {instancePath:instancePath+"/workPackages/" + i6+"/dropped/at",schemaPath:"#/$defs/decision/properties/at/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err126];
}
else {
vErrors.push(err126);
}
errors++;
}
}
else {
const err127 = {instancePath:instancePath+"/workPackages/" + i6+"/dropped/at",schemaPath:"#/$defs/decision/properties/at/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err127];
}
else {
vErrors.push(err127);
}
errors++;
}
}
if(data50.delegated !== undefined){
if(true !== data50.delegated){
const err128 = {instancePath:instancePath+"/workPackages/" + i6+"/dropped/delegated",schemaPath:"#/$defs/decision/properties/delegated/const",keyword:"const",params:{allowedValue: true},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err128];
}
else {
vErrors.push(err128);
}
errors++;
}
}
}
else {
const err129 = {instancePath:instancePath+"/workPackages/" + i6+"/dropped",schemaPath:"#/$defs/decision/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err129];
}
else {
vErrors.push(err129);
}
errors++;
}
}
if(data33.overruled !== undefined){
let data54 = data33.overruled;
if(data54 && typeof data54 == "object" && !Array.isArray(data54)){
if(data54.reason === undefined){
const err130 = {instancePath:instancePath+"/workPackages/" + i6+"/overruled",schemaPath:"#/$defs/decision/required",keyword:"required",params:{missingProperty: "reason"},message:"must have required property '"+"reason"+"'"};
if(vErrors === null){
vErrors = [err130];
}
else {
vErrors.push(err130);
}
errors++;
}
if(data54.at === undefined){
const err131 = {instancePath:instancePath+"/workPackages/" + i6+"/overruled",schemaPath:"#/$defs/decision/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err131];
}
else {
vErrors.push(err131);
}
errors++;
}
for(const key10 in data54){
if(!(((key10 === "reason") || (key10 === "at")) || (key10 === "delegated"))){
const err132 = {instancePath:instancePath+"/workPackages/" + i6+"/overruled",schemaPath:"#/$defs/decision/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key10},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err132];
}
else {
vErrors.push(err132);
}
errors++;
}
}
if(data54.reason !== undefined){
let data55 = data54.reason;
if(typeof data55 === "string"){
if(func2(data55) > 500){
const err133 = {instancePath:instancePath+"/workPackages/" + i6+"/overruled/reason",schemaPath:"#/$defs/decision/properties/reason/maxLength",keyword:"maxLength",params:{limit: 500},message:"must NOT have more than 500 characters"};
if(vErrors === null){
vErrors = [err133];
}
else {
vErrors.push(err133);
}
errors++;
}
if(func2(data55) < 1){
const err134 = {instancePath:instancePath+"/workPackages/" + i6+"/overruled/reason",schemaPath:"#/$defs/decision/properties/reason/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err134];
}
else {
vErrors.push(err134);
}
errors++;
}
}
else {
const err135 = {instancePath:instancePath+"/workPackages/" + i6+"/overruled/reason",schemaPath:"#/$defs/decision/properties/reason/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err135];
}
else {
vErrors.push(err135);
}
errors++;
}
}
if(data54.at !== undefined){
let data56 = data54.at;
if(typeof data56 === "string"){
if(func2(data56) < 1){
const err136 = {instancePath:instancePath+"/workPackages/" + i6+"/overruled/at",schemaPath:"#/$defs/decision/properties/at/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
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
const err137 = {instancePath:instancePath+"/workPackages/" + i6+"/overruled/at",schemaPath:"#/$defs/decision/properties/at/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err137];
}
else {
vErrors.push(err137);
}
errors++;
}
}
if(data54.delegated !== undefined){
if(true !== data54.delegated){
const err138 = {instancePath:instancePath+"/workPackages/" + i6+"/overruled/delegated",schemaPath:"#/$defs/decision/properties/delegated/const",keyword:"const",params:{allowedValue: true},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err138];
}
else {
vErrors.push(err138);
}
errors++;
}
}
}
else {
const err139 = {instancePath:instancePath+"/workPackages/" + i6+"/overruled",schemaPath:"#/$defs/decision/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err139];
}
else {
vErrors.push(err139);
}
errors++;
}
}
if(data33.checkFailures !== undefined){
let data58 = data33.checkFailures;
if(!(((typeof data58 == "number") && (!(data58 % 1) && !isNaN(data58))) && (isFinite(data58)))){
const err140 = {instancePath:instancePath+"/workPackages/" + i6+"/checkFailures",schemaPath:"#/properties/workPackages/items/properties/checkFailures/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err140];
}
else {
vErrors.push(err140);
}
errors++;
}
if((typeof data58 == "number") && (isFinite(data58))){
if(data58 < 0 || isNaN(data58)){
const err141 = {instancePath:instancePath+"/workPackages/" + i6+"/checkFailures",schemaPath:"#/properties/workPackages/items/properties/checkFailures/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"};
if(vErrors === null){
vErrors = [err141];
}
else {
vErrors.push(err141);
}
errors++;
}
}
}
if(data33.retry !== undefined){
let data59 = data33.retry;
if(data59 && typeof data59 == "object" && !Array.isArray(data59)){
if(data59.failure === undefined){
const err142 = {instancePath:instancePath+"/workPackages/" + i6+"/retry",schemaPath:"#/properties/workPackages/items/properties/retry/required",keyword:"required",params:{missingProperty: "failure"},message:"must have required property '"+"failure"+"'"};
if(vErrors === null){
vErrors = [err142];
}
else {
vErrors.push(err142);
}
errors++;
}
for(const key11 in data59){
if(!((key11 === "failure") || (key11 === "instructions"))){
const err143 = {instancePath:instancePath+"/workPackages/" + i6+"/retry",schemaPath:"#/properties/workPackages/items/properties/retry/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key11},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err143];
}
else {
vErrors.push(err143);
}
errors++;
}
}
if(data59.failure !== undefined){
let data60 = data59.failure;
if(!(((typeof data60 == "number") && (!(data60 % 1) && !isNaN(data60))) && (isFinite(data60)))){
const err144 = {instancePath:instancePath+"/workPackages/" + i6+"/retry/failure",schemaPath:"#/properties/workPackages/items/properties/retry/properties/failure/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err144];
}
else {
vErrors.push(err144);
}
errors++;
}
if((typeof data60 == "number") && (isFinite(data60))){
if(data60 < 1 || isNaN(data60)){
const err145 = {instancePath:instancePath+"/workPackages/" + i6+"/retry/failure",schemaPath:"#/properties/workPackages/items/properties/retry/properties/failure/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err145];
}
else {
vErrors.push(err145);
}
errors++;
}
}
}
if(data59.instructions !== undefined){
let data61 = data59.instructions;
if(typeof data61 === "string"){
if(func2(data61) > 2000){
const err146 = {instancePath:instancePath+"/workPackages/" + i6+"/retry/instructions",schemaPath:"#/properties/workPackages/items/properties/retry/properties/instructions/maxLength",keyword:"maxLength",params:{limit: 2000},message:"must NOT have more than 2000 characters"};
if(vErrors === null){
vErrors = [err146];
}
else {
vErrors.push(err146);
}
errors++;
}
if(func2(data61) < 1){
const err147 = {instancePath:instancePath+"/workPackages/" + i6+"/retry/instructions",schemaPath:"#/properties/workPackages/items/properties/retry/properties/instructions/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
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
const err148 = {instancePath:instancePath+"/workPackages/" + i6+"/retry/instructions",schemaPath:"#/properties/workPackages/items/properties/retry/properties/instructions/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err148];
}
else {
vErrors.push(err148);
}
errors++;
}
}
}
else {
const err149 = {instancePath:instancePath+"/workPackages/" + i6+"/retry",schemaPath:"#/properties/workPackages/items/properties/retry/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err149];
}
else {
vErrors.push(err149);
}
errors++;
}
}
}
else {
const err150 = {instancePath:instancePath+"/workPackages/" + i6,schemaPath:"#/properties/workPackages/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err150];
}
else {
vErrors.push(err150);
}
errors++;
}
}
}
else {
const err151 = {instancePath:instancePath+"/workPackages",schemaPath:"#/properties/workPackages/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err151];
}
else {
vErrors.push(err151);
}
errors++;
}
}
if(data.activeWorkPackage !== undefined){
let data62 = data.activeWorkPackage;
const _errs137 = errors;
let valid36 = false;
const _errs138 = errors;
if(typeof data62 === "string"){
if(func2(data62) > 80){
const err152 = {instancePath:instancePath+"/activeWorkPackage",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err152];
}
else {
vErrors.push(err152);
}
errors++;
}
if(!pattern4.test(data62)){
const err153 = {instancePath:instancePath+"/activeWorkPackage",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err153];
}
else {
vErrors.push(err153);
}
errors++;
}
}
else {
const err154 = {instancePath:instancePath+"/activeWorkPackage",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err154];
}
else {
vErrors.push(err154);
}
errors++;
}
var _valid0 = _errs138 === errors;
valid36 = valid36 || _valid0;
const _errs141 = errors;
if(data62 !== null){
const err155 = {instancePath:instancePath+"/activeWorkPackage",schemaPath:"#/properties/activeWorkPackage/anyOf/1/type",keyword:"type",params:{type: "null"},message:"must be null"};
if(vErrors === null){
vErrors = [err155];
}
else {
vErrors.push(err155);
}
errors++;
}
var _valid0 = _errs141 === errors;
valid36 = valid36 || _valid0;
if(!valid36){
const err156 = {instancePath:instancePath+"/activeWorkPackage",schemaPath:"#/properties/activeWorkPackage/anyOf",keyword:"anyOf",params:{},message:"must match a schema in anyOf"};
if(vErrors === null){
vErrors = [err156];
}
else {
vErrors.push(err156);
}
errors++;
}
else {
errors = _errs137;
if(vErrors !== null){
if(_errs137){
vErrors.length = _errs137;
}
else {
vErrors = null;
}
}
}
}
if(data.closing !== undefined){
let data63 = data.closing;
if(Array.isArray(data63)){
const len6 = data63.length;
for(let i8=0; i8<len6; i8++){
let data64 = data63[i8];
if(data64 && typeof data64 == "object" && !Array.isArray(data64)){
if(data64.kind === undefined){
const err157 = {instancePath:instancePath+"/closing/" + i8,schemaPath:"#/$defs/check/required",keyword:"required",params:{missingProperty: "kind"},message:"must have required property '"+"kind"+"'"};
if(vErrors === null){
vErrors = [err157];
}
else {
vErrors.push(err157);
}
errors++;
}
if(data64.command === undefined){
const err158 = {instancePath:instancePath+"/closing/" + i8,schemaPath:"#/$defs/check/required",keyword:"required",params:{missingProperty: "command"},message:"must have required property '"+"command"+"'"};
if(vErrors === null){
vErrors = [err158];
}
else {
vErrors.push(err158);
}
errors++;
}
if(data64.exitCode === undefined){
const err159 = {instancePath:instancePath+"/closing/" + i8,schemaPath:"#/$defs/check/required",keyword:"required",params:{missingProperty: "exitCode"},message:"must have required property '"+"exitCode"+"'"};
if(vErrors === null){
vErrors = [err159];
}
else {
vErrors.push(err159);
}
errors++;
}
for(const key12 in data64){
if(!((((key12 === "kind") || (key12 === "command")) || (key12 === "exitCode")) || (key12 === "skipped"))){
const err160 = {instancePath:instancePath+"/closing/" + i8,schemaPath:"#/$defs/check/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key12},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err160];
}
else {
vErrors.push(err160);
}
errors++;
}
}
if(data64.kind !== undefined){
let data65 = data64.kind;
if(!((data65 === "impacted") || (data65 === "full"))){
const err161 = {instancePath:instancePath+"/closing/" + i8+"/kind",schemaPath:"#/$defs/check/properties/kind/enum",keyword:"enum",params:{allowedValues: schema49.properties.kind.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err161];
}
else {
vErrors.push(err161);
}
errors++;
}
}
if(data64.command !== undefined){
let data66 = data64.command;
if(typeof data66 === "string"){
if(func2(data66) < 1){
const err162 = {instancePath:instancePath+"/closing/" + i8+"/command",schemaPath:"#/$defs/check/properties/command/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err162];
}
else {
vErrors.push(err162);
}
errors++;
}
}
else {
const err163 = {instancePath:instancePath+"/closing/" + i8+"/command",schemaPath:"#/$defs/check/properties/command/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err163];
}
else {
vErrors.push(err163);
}
errors++;
}
}
if(data64.exitCode !== undefined){
let data67 = data64.exitCode;
if((!(((typeof data67 == "number") && (!(data67 % 1) && !isNaN(data67))) && (isFinite(data67)))) && (data67 !== null)){
const err164 = {instancePath:instancePath+"/closing/" + i8+"/exitCode",schemaPath:"#/$defs/check/properties/exitCode/type",keyword:"type",params:{type: schema49.properties.exitCode.type},message:"must be integer,null"};
if(vErrors === null){
vErrors = [err164];
}
else {
vErrors.push(err164);
}
errors++;
}
}
if(data64.skipped !== undefined){
if(typeof data64.skipped !== "string"){
const err165 = {instancePath:instancePath+"/closing/" + i8+"/skipped",schemaPath:"#/$defs/check/properties/skipped/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err165];
}
else {
vErrors.push(err165);
}
errors++;
}
}
}
else {
const err166 = {instancePath:instancePath+"/closing/" + i8,schemaPath:"#/$defs/check/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err166];
}
else {
vErrors.push(err166);
}
errors++;
}
}
}
else {
const err167 = {instancePath:instancePath+"/closing",schemaPath:"#/properties/closing/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err167];
}
else {
vErrors.push(err167);
}
errors++;
}
}
if(data.delegated !== undefined){
let data69 = data.delegated;
if(Array.isArray(data69)){
const len7 = data69.length;
for(let i9=0; i9<len7; i9++){
let data70 = data69[i9];
if(data70 && typeof data70 == "object" && !Array.isArray(data70)){
if(data70.kind === undefined){
const err168 = {instancePath:instancePath+"/delegated/" + i9,schemaPath:"#/properties/delegated/items/required",keyword:"required",params:{missingProperty: "kind"},message:"must have required property '"+"kind"+"'"};
if(vErrors === null){
vErrors = [err168];
}
else {
vErrors.push(err168);
}
errors++;
}
if(data70.subject === undefined){
const err169 = {instancePath:instancePath+"/delegated/" + i9,schemaPath:"#/properties/delegated/items/required",keyword:"required",params:{missingProperty: "subject"},message:"must have required property '"+"subject"+"'"};
if(vErrors === null){
vErrors = [err169];
}
else {
vErrors.push(err169);
}
errors++;
}
if(data70.by === undefined){
const err170 = {instancePath:instancePath+"/delegated/" + i9,schemaPath:"#/properties/delegated/items/required",keyword:"required",params:{missingProperty: "by"},message:"must have required property '"+"by"+"'"};
if(vErrors === null){
vErrors = [err170];
}
else {
vErrors.push(err170);
}
errors++;
}
if(data70.reason === undefined){
const err171 = {instancePath:instancePath+"/delegated/" + i9,schemaPath:"#/properties/delegated/items/required",keyword:"required",params:{missingProperty: "reason"},message:"must have required property '"+"reason"+"'"};
if(vErrors === null){
vErrors = [err171];
}
else {
vErrors.push(err171);
}
errors++;
}
if(data70.at === undefined){
const err172 = {instancePath:instancePath+"/delegated/" + i9,schemaPath:"#/properties/delegated/items/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err172];
}
else {
vErrors.push(err172);
}
errors++;
}
for(const key13 in data70){
if(!(((((((key13 === "kind") || (key13 === "subject")) || (key13 === "by")) || (key13 === "reason")) || (key13 === "at")) || (key13 === "failure")) || (key13 === "followUps"))){
const err173 = {instancePath:instancePath+"/delegated/" + i9,schemaPath:"#/properties/delegated/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key13},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err173];
}
else {
vErrors.push(err173);
}
errors++;
}
}
if(data70.kind !== undefined){
let data71 = data70.kind;
if(!(((((((data71 === "approve") || (data71 === "leave-out")) || (data71 === "settle-conflict")) || (data71 === "decline")) || (data71 === "retry")) || (data71 === "overrule")) || (data71 === "drop"))){
const err174 = {instancePath:instancePath+"/delegated/" + i9+"/kind",schemaPath:"#/properties/delegated/items/properties/kind/enum",keyword:"enum",params:{allowedValues: schema45.properties.delegated.items.properties.kind.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err174];
}
else {
vErrors.push(err174);
}
errors++;
}
}
if(data70.subject !== undefined){
let data72 = data70.subject;
if(typeof data72 === "string"){
if(func2(data72) > 80){
const err175 = {instancePath:instancePath+"/delegated/" + i9+"/subject",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err175];
}
else {
vErrors.push(err175);
}
errors++;
}
if(!pattern4.test(data72)){
const err176 = {instancePath:instancePath+"/delegated/" + i9+"/subject",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err176];
}
else {
vErrors.push(err176);
}
errors++;
}
}
else {
const err177 = {instancePath:instancePath+"/delegated/" + i9+"/subject",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err177];
}
else {
vErrors.push(err177);
}
errors++;
}
}
if(data70.by !== undefined){
let data73 = data70.by;
if(!((data73 === "agent") || (data73 === "rule"))){
const err178 = {instancePath:instancePath+"/delegated/" + i9+"/by",schemaPath:"#/properties/delegated/items/properties/by/enum",keyword:"enum",params:{allowedValues: schema45.properties.delegated.items.properties.by.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err178];
}
else {
vErrors.push(err178);
}
errors++;
}
}
if(data70.reason !== undefined){
let data74 = data70.reason;
if(typeof data74 === "string"){
if(func2(data74) < 1){
const err179 = {instancePath:instancePath+"/delegated/" + i9+"/reason",schemaPath:"#/properties/delegated/items/properties/reason/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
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
const err180 = {instancePath:instancePath+"/delegated/" + i9+"/reason",schemaPath:"#/properties/delegated/items/properties/reason/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err180];
}
else {
vErrors.push(err180);
}
errors++;
}
}
if(data70.at !== undefined){
let data75 = data70.at;
if(typeof data75 === "string"){
if(func2(data75) < 1){
const err181 = {instancePath:instancePath+"/delegated/" + i9+"/at",schemaPath:"#/properties/delegated/items/properties/at/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err181];
}
else {
vErrors.push(err181);
}
errors++;
}
}
else {
const err182 = {instancePath:instancePath+"/delegated/" + i9+"/at",schemaPath:"#/properties/delegated/items/properties/at/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err182];
}
else {
vErrors.push(err182);
}
errors++;
}
}
if(data70.failure !== undefined){
let data76 = data70.failure;
if(!(((typeof data76 == "number") && (!(data76 % 1) && !isNaN(data76))) && (isFinite(data76)))){
const err183 = {instancePath:instancePath+"/delegated/" + i9+"/failure",schemaPath:"#/properties/delegated/items/properties/failure/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err183];
}
else {
vErrors.push(err183);
}
errors++;
}
if((typeof data76 == "number") && (isFinite(data76))){
if(data76 < 0 || isNaN(data76)){
const err184 = {instancePath:instancePath+"/delegated/" + i9+"/failure",schemaPath:"#/properties/delegated/items/properties/failure/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"};
if(vErrors === null){
vErrors = [err184];
}
else {
vErrors.push(err184);
}
errors++;
}
}
}
if(data70.followUps !== undefined){
let data77 = data70.followUps;
if(Array.isArray(data77)){
const len8 = data77.length;
for(let i10=0; i10<len8; i10++){
let data78 = data77[i10];
if(typeof data78 === "string"){
if(func2(data78) < 1){
const err185 = {instancePath:instancePath+"/delegated/" + i9+"/followUps/" + i10,schemaPath:"#/properties/delegated/items/properties/followUps/items/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err185];
}
else {
vErrors.push(err185);
}
errors++;
}
}
else {
const err186 = {instancePath:instancePath+"/delegated/" + i9+"/followUps/" + i10,schemaPath:"#/properties/delegated/items/properties/followUps/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err186];
}
else {
vErrors.push(err186);
}
errors++;
}
}
}
else {
const err187 = {instancePath:instancePath+"/delegated/" + i9+"/followUps",schemaPath:"#/properties/delegated/items/properties/followUps/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err187];
}
else {
vErrors.push(err187);
}
errors++;
}
}
}
else {
const err188 = {instancePath:instancePath+"/delegated/" + i9,schemaPath:"#/properties/delegated/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err188];
}
else {
vErrors.push(err188);
}
errors++;
}
}
}
else {
const err189 = {instancePath:instancePath+"/delegated",schemaPath:"#/properties/delegated/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err189];
}
else {
vErrors.push(err189);
}
errors++;
}
}
if(data.autonomous !== undefined){
let data79 = data.autonomous;
if(data79 && typeof data79 == "object" && !Array.isArray(data79)){
if(data79.grantedAt === undefined){
const err190 = {instancePath:instancePath+"/autonomous",schemaPath:"#/properties/autonomous/required",keyword:"required",params:{missingProperty: "grantedAt"},message:"must have required property '"+"grantedAt"+"'"};
if(vErrors === null){
vErrors = [err190];
}
else {
vErrors.push(err190);
}
errors++;
}
if(data79.issued === undefined){
const err191 = {instancePath:instancePath+"/autonomous",schemaPath:"#/properties/autonomous/required",keyword:"required",params:{missingProperty: "issued"},message:"must have required property '"+"issued"+"'"};
if(vErrors === null){
vErrors = [err191];
}
else {
vErrors.push(err191);
}
errors++;
}
for(const key14 in data79){
if(!(((((key14 === "grantedAt") || (key14 === "issued")) || (key14 === "closingRuns")) || (key14 === "giveUp")) || (key14 === "stopped"))){
const err192 = {instancePath:instancePath+"/autonomous",schemaPath:"#/properties/autonomous/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key14},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err192];
}
else {
vErrors.push(err192);
}
errors++;
}
}
if(data79.grantedAt !== undefined){
let data80 = data79.grantedAt;
if(typeof data80 === "string"){
if(func2(data80) < 1){
const err193 = {instancePath:instancePath+"/autonomous/grantedAt",schemaPath:"#/properties/autonomous/properties/grantedAt/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err193];
}
else {
vErrors.push(err193);
}
errors++;
}
}
else {
const err194 = {instancePath:instancePath+"/autonomous/grantedAt",schemaPath:"#/properties/autonomous/properties/grantedAt/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err194];
}
else {
vErrors.push(err194);
}
errors++;
}
}
if(data79.issued !== undefined){
let data81 = data79.issued;
if(Array.isArray(data81)){
const len9 = data81.length;
for(let i11=0; i11<len9; i11++){
let data82 = data81[i11];
if(data82 && typeof data82 == "object" && !Array.isArray(data82)){
if(data82.key === undefined){
const err195 = {instancePath:instancePath+"/autonomous/issued/" + i11,schemaPath:"#/properties/autonomous/properties/issued/items/required",keyword:"required",params:{missingProperty: "key"},message:"must have required property '"+"key"+"'"};
if(vErrors === null){
vErrors = [err195];
}
else {
vErrors.push(err195);
}
errors++;
}
if(data82.count === undefined){
const err196 = {instancePath:instancePath+"/autonomous/issued/" + i11,schemaPath:"#/properties/autonomous/properties/issued/items/required",keyword:"required",params:{missingProperty: "count"},message:"must have required property '"+"count"+"'"};
if(vErrors === null){
vErrors = [err196];
}
else {
vErrors.push(err196);
}
errors++;
}
if(data82.at === undefined){
const err197 = {instancePath:instancePath+"/autonomous/issued/" + i11,schemaPath:"#/properties/autonomous/properties/issued/items/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err197];
}
else {
vErrors.push(err197);
}
errors++;
}
for(const key15 in data82){
if(!(((key15 === "key") || (key15 === "count")) || (key15 === "at"))){
const err198 = {instancePath:instancePath+"/autonomous/issued/" + i11,schemaPath:"#/properties/autonomous/properties/issued/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key15},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err198];
}
else {
vErrors.push(err198);
}
errors++;
}
}
if(data82.key !== undefined){
let data83 = data82.key;
if(typeof data83 === "string"){
if(func2(data83) < 1){
const err199 = {instancePath:instancePath+"/autonomous/issued/" + i11+"/key",schemaPath:"#/properties/autonomous/properties/issued/items/properties/key/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err199];
}
else {
vErrors.push(err199);
}
errors++;
}
}
else {
const err200 = {instancePath:instancePath+"/autonomous/issued/" + i11+"/key",schemaPath:"#/properties/autonomous/properties/issued/items/properties/key/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err200];
}
else {
vErrors.push(err200);
}
errors++;
}
}
if(data82.count !== undefined){
let data84 = data82.count;
if(!(((typeof data84 == "number") && (!(data84 % 1) && !isNaN(data84))) && (isFinite(data84)))){
const err201 = {instancePath:instancePath+"/autonomous/issued/" + i11+"/count",schemaPath:"#/properties/autonomous/properties/issued/items/properties/count/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err201];
}
else {
vErrors.push(err201);
}
errors++;
}
if((typeof data84 == "number") && (isFinite(data84))){
if(data84 < 1 || isNaN(data84)){
const err202 = {instancePath:instancePath+"/autonomous/issued/" + i11+"/count",schemaPath:"#/properties/autonomous/properties/issued/items/properties/count/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
if(vErrors === null){
vErrors = [err202];
}
else {
vErrors.push(err202);
}
errors++;
}
}
}
if(data82.at !== undefined){
let data85 = data82.at;
if(typeof data85 === "string"){
if(func2(data85) < 1){
const err203 = {instancePath:instancePath+"/autonomous/issued/" + i11+"/at",schemaPath:"#/properties/autonomous/properties/issued/items/properties/at/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err203];
}
else {
vErrors.push(err203);
}
errors++;
}
}
else {
const err204 = {instancePath:instancePath+"/autonomous/issued/" + i11+"/at",schemaPath:"#/properties/autonomous/properties/issued/items/properties/at/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err204];
}
else {
vErrors.push(err204);
}
errors++;
}
}
}
else {
const err205 = {instancePath:instancePath+"/autonomous/issued/" + i11,schemaPath:"#/properties/autonomous/properties/issued/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err205];
}
else {
vErrors.push(err205);
}
errors++;
}
}
}
else {
const err206 = {instancePath:instancePath+"/autonomous/issued",schemaPath:"#/properties/autonomous/properties/issued/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err206];
}
else {
vErrors.push(err206);
}
errors++;
}
}
if(data79.closingRuns !== undefined){
let data86 = data79.closingRuns;
if(!(((typeof data86 == "number") && (!(data86 % 1) && !isNaN(data86))) && (isFinite(data86)))){
const err207 = {instancePath:instancePath+"/autonomous/closingRuns",schemaPath:"#/properties/autonomous/properties/closingRuns/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err207];
}
else {
vErrors.push(err207);
}
errors++;
}
if((typeof data86 == "number") && (isFinite(data86))){
if(data86 < 0 || isNaN(data86)){
const err208 = {instancePath:instancePath+"/autonomous/closingRuns",schemaPath:"#/properties/autonomous/properties/closingRuns/minimum",keyword:"minimum",params:{comparison: ">=", limit: 0},message:"must be >= 0"};
if(vErrors === null){
vErrors = [err208];
}
else {
vErrors.push(err208);
}
errors++;
}
}
}
if(data79.giveUp !== undefined){
let data87 = data79.giveUp;
if(data87 && typeof data87 == "object" && !Array.isArray(data87)){
if(data87.workPackageId === undefined){
const err209 = {instancePath:instancePath+"/autonomous/giveUp",schemaPath:"#/properties/autonomous/properties/giveUp/required",keyword:"required",params:{missingProperty: "workPackageId"},message:"must have required property '"+"workPackageId"+"'"};
if(vErrors === null){
vErrors = [err209];
}
else {
vErrors.push(err209);
}
errors++;
}
if(data87.reason === undefined){
const err210 = {instancePath:instancePath+"/autonomous/giveUp",schemaPath:"#/properties/autonomous/properties/giveUp/required",keyword:"required",params:{missingProperty: "reason"},message:"must have required property '"+"reason"+"'"};
if(vErrors === null){
vErrors = [err210];
}
else {
vErrors.push(err210);
}
errors++;
}
for(const key16 in data87){
if(!((key16 === "workPackageId") || (key16 === "reason"))){
const err211 = {instancePath:instancePath+"/autonomous/giveUp",schemaPath:"#/properties/autonomous/properties/giveUp/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key16},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err211];
}
else {
vErrors.push(err211);
}
errors++;
}
}
if(data87.workPackageId !== undefined){
let data88 = data87.workPackageId;
if(typeof data88 === "string"){
if(func2(data88) > 80){
const err212 = {instancePath:instancePath+"/autonomous/giveUp/workPackageId",schemaPath:"#/$defs/id/maxLength",keyword:"maxLength",params:{limit: 80},message:"must NOT have more than 80 characters"};
if(vErrors === null){
vErrors = [err212];
}
else {
vErrors.push(err212);
}
errors++;
}
if(!pattern4.test(data88)){
const err213 = {instancePath:instancePath+"/autonomous/giveUp/workPackageId",schemaPath:"#/$defs/id/pattern",keyword:"pattern",params:{pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*$"},message:"must match pattern \""+"^[A-Za-z0-9][A-Za-z0-9._-]*$"+"\""};
if(vErrors === null){
vErrors = [err213];
}
else {
vErrors.push(err213);
}
errors++;
}
}
else {
const err214 = {instancePath:instancePath+"/autonomous/giveUp/workPackageId",schemaPath:"#/$defs/id/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err214];
}
else {
vErrors.push(err214);
}
errors++;
}
}
if(data87.reason !== undefined){
let data89 = data87.reason;
if(typeof data89 === "string"){
if(func2(data89) < 1){
const err215 = {instancePath:instancePath+"/autonomous/giveUp/reason",schemaPath:"#/properties/autonomous/properties/giveUp/properties/reason/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err215];
}
else {
vErrors.push(err215);
}
errors++;
}
}
else {
const err216 = {instancePath:instancePath+"/autonomous/giveUp/reason",schemaPath:"#/properties/autonomous/properties/giveUp/properties/reason/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err216];
}
else {
vErrors.push(err216);
}
errors++;
}
}
}
else {
const err217 = {instancePath:instancePath+"/autonomous/giveUp",schemaPath:"#/properties/autonomous/properties/giveUp/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err217];
}
else {
vErrors.push(err217);
}
errors++;
}
}
if(data79.stopped !== undefined){
let data90 = data79.stopped;
if(data90 && typeof data90 == "object" && !Array.isArray(data90)){
if(data90.code === undefined){
const err218 = {instancePath:instancePath+"/autonomous/stopped",schemaPath:"#/properties/autonomous/properties/stopped/required",keyword:"required",params:{missingProperty: "code"},message:"must have required property '"+"code"+"'"};
if(vErrors === null){
vErrors = [err218];
}
else {
vErrors.push(err218);
}
errors++;
}
if(data90.reason === undefined){
const err219 = {instancePath:instancePath+"/autonomous/stopped",schemaPath:"#/properties/autonomous/properties/stopped/required",keyword:"required",params:{missingProperty: "reason"},message:"must have required property '"+"reason"+"'"};
if(vErrors === null){
vErrors = [err219];
}
else {
vErrors.push(err219);
}
errors++;
}
if(data90.at === undefined){
const err220 = {instancePath:instancePath+"/autonomous/stopped",schemaPath:"#/properties/autonomous/properties/stopped/required",keyword:"required",params:{missingProperty: "at"},message:"must have required property '"+"at"+"'"};
if(vErrors === null){
vErrors = [err220];
}
else {
vErrors.push(err220);
}
errors++;
}
for(const key17 in data90){
if(!(((key17 === "code") || (key17 === "reason")) || (key17 === "at"))){
const err221 = {instancePath:instancePath+"/autonomous/stopped",schemaPath:"#/properties/autonomous/properties/stopped/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key17},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err221];
}
else {
vErrors.push(err221);
}
errors++;
}
}
if(data90.code !== undefined){
let data91 = data90.code;
if(!((((((((data91 === "audit-invalid") || (data91 === "approval-void")) || (data91 === "stray-changes")) || (data91 === "agent-failed")) || (data91 === "no-plan-decision")) || (data91 === "step-refused")) || (data91 === "closing-checks-failed")) || (data91 === "blocked"))){
const err222 = {instancePath:instancePath+"/autonomous/stopped/code",schemaPath:"#/properties/autonomous/properties/stopped/properties/code/enum",keyword:"enum",params:{allowedValues: schema45.properties.autonomous.properties.stopped.properties.code.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err222];
}
else {
vErrors.push(err222);
}
errors++;
}
}
if(data90.reason !== undefined){
let data92 = data90.reason;
if(typeof data92 === "string"){
if(func2(data92) < 1){
const err223 = {instancePath:instancePath+"/autonomous/stopped/reason",schemaPath:"#/properties/autonomous/properties/stopped/properties/reason/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err223];
}
else {
vErrors.push(err223);
}
errors++;
}
}
else {
const err224 = {instancePath:instancePath+"/autonomous/stopped/reason",schemaPath:"#/properties/autonomous/properties/stopped/properties/reason/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err224];
}
else {
vErrors.push(err224);
}
errors++;
}
}
if(data90.at !== undefined){
let data93 = data90.at;
if(typeof data93 === "string"){
if(func2(data93) < 1){
const err225 = {instancePath:instancePath+"/autonomous/stopped/at",schemaPath:"#/properties/autonomous/properties/stopped/properties/at/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err225];
}
else {
vErrors.push(err225);
}
errors++;
}
}
else {
const err226 = {instancePath:instancePath+"/autonomous/stopped/at",schemaPath:"#/properties/autonomous/properties/stopped/properties/at/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err226];
}
else {
vErrors.push(err226);
}
errors++;
}
}
}
else {
const err227 = {instancePath:instancePath+"/autonomous/stopped",schemaPath:"#/properties/autonomous/properties/stopped/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err227];
}
else {
vErrors.push(err227);
}
errors++;
}
}
}
else {
const err228 = {instancePath:instancePath+"/autonomous",schemaPath:"#/properties/autonomous/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err228];
}
else {
vErrors.push(err228);
}
errors++;
}
}
}
else {
const err229 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err229];
}
else {
vErrors.push(err229);
}
errors++;
}
validate22.errors = vErrors;
return errors === 0;
}
validate22.evaluated = {"props":true,"dynamicProps":false,"dynamicItems":false};

