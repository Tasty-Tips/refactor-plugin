// Generated from schemas/project-config.schema.json by scripts/dev/generate-validators.mjs. Do not edit.
"use strict";
export const validate = validate37;
export default validate37;
const schema139 = {"$schema":"https://json-schema.org/draft/2020-12/schema","$id":"project-config.schema.json","title":"Refactor plugin project config","description":"What the refactor plugin needs to know about the repository it audits. Lives at .claude/refactor.config.json in that repository.","type":"object","additionalProperties":false,"required":["schemaVersion","artifactRoot"],"properties":{"$schema":{"description":"Optional pointer to this schema, for editors.","type":"string"},"schemaVersion":{"description":"Version of this config format.","const":1},"artifactRoot":{"description":"Directory, relative to the repository root, where audits keep their state, findings and reports.","$ref":"#/$defs/repositoryPath"},"entryPoint":{"description":"The repository's own short page about the plugin: where to get it, how to run it, where findings live.","$ref":"#/$defs/repositoryPath"},"baseBranch":{"description":"Branch an audit starts from and compares against. Default: main. No whitespace, and no leading dash (it would read as an option to git).","type":"string","pattern":"^[^-\\s][^\\s]*$"},"conventions":{"description":"Files that state the repository's engineering conventions. Agents measure code against them; the plugin never copies them.","type":"array","uniqueItems":true,"items":{"$ref":"#/$defs/repositoryPath"}},"exclude":{"description":"Paths left out of the inventory, each with the reason (generated, vendored, ...).","type":"array","items":{"type":"object","additionalProperties":false,"required":["path","reason"],"properties":{"path":{"description":"A file, a directory or a glob, relative to the repository root.","$ref":"#/$defs/repositoryPath"},"reason":{"type":"string","minLength":1}}}},"include":{"description":"Paths (a file, a directory or a glob) that stay in the inventory although a built-in exclusion would leave them out (lockfiles, vendored directories, files marked as generated).","type":"array","uniqueItems":true,"items":{"$ref":"#/$defs/repositoryPath"}},"technologies":{"description":"Corrections to what the manifests say about which technology a path uses (the names of the plugin's method catalogue, as `refactor-audit methods` lists them). A method of one technology is assigned where the technology is. Later entries are applied after earlier ones.","type":"array","items":{"type":"object","additionalProperties":false,"required":["path"],"minProperties":2,"properties":{"path":{"description":"A file, a directory or a glob, relative to the repository root.","$ref":"#/$defs/repositoryPath"},"add":{"description":"Technologies the path uses although no manifest above it declares them.","$ref":"#/$defs/technologyNames"},"remove":{"description":"Technologies a manifest declares that the path does not use.","$ref":"#/$defs/technologyNames"}}}},"partition":{"description":"How large one discovery assignment may be. A scope above either limit is divided along its directories.","type":"object","additionalProperties":false,"properties":{"maxFiles":{"description":"Most files in one assignment. Default: 80.","type":"integer","minimum":1},"maxBytes":{"description":"Most bytes of files in one assignment. Default: 300000.","type":"integer","minimum":1}}},"waveSize":{"description":"How many agents of one stage are started side by side. Default: 4.","type":"integer","minimum":1,"maximum":20},"checks":{"description":"The repository's own verification commands. The plugin runs them as given and never starts or stops services.","type":"object","additionalProperties":false,"properties":{"impacted":{"description":"Checks for what a change reaches.","$ref":"#/$defs/checkList"},"full":{"description":"Checks for the whole repository.","$ref":"#/$defs/checkList"}}},"models":{"description":"Model and effort per role, passed on every agent call.","type":"object","additionalProperties":false,"properties":{"specialist":{"$ref":"#/$defs/modelChoice"},"reviewer":{"$ref":"#/$defs/modelChoice"},"architect":{"$ref":"#/$defs/modelChoice"},"implementer":{"$ref":"#/$defs/modelChoice"},"verifier":{"$ref":"#/$defs/modelChoice"},"decider":{"$ref":"#/$defs/modelChoice"}}}},"$defs":{"repositoryPath":{"description":"A path relative to the repository root: forward slashes, no leading slash, tilde or drive letter, no '..' segment, no control characters.","type":"string","minLength":1,"pattern":"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},"technologyNames":{"type":"array","minItems":1,"uniqueItems":true,"items":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]{0,63}$"}},"checkList":{"type":"array","items":{"type":"object","additionalProperties":false,"required":["command"],"properties":{"command":{"description":"Shell command, run from the repository root.","type":"string","minLength":1},"needsServices":{"description":"True when the command needs services the operator runs (a local database, a queue). The plugin asks before running it.","type":"boolean"},"onFailure":{"description":"What a failure of this command before the audit means. record (default): the audit starts, and the command cannot count as a regression later. block: no audit starts until it passes.","enum":["record","block"]}}}},"modelChoice":{"type":"object","additionalProperties":false,"required":["model"],"properties":{"model":{"description":"A model alias or id that Claude Code accepts.","type":"string","minLength":1},"effort":{"enum":["low","medium","high","xhigh","max"]}}}}};
const schema140 = {"description":"A path relative to the repository root: forward slashes, no leading slash, tilde or drive letter, no '..' segment, no control characters.","type":"string","minLength":1,"pattern":"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"};
const schema146 = {"type":"array","minItems":1,"uniqueItems":true,"items":{"type":"string","pattern":"^[a-z0-9][a-z0-9-]{0,63}$"}};
const schema148 = {"type":"array","items":{"type":"object","additionalProperties":false,"required":["command"],"properties":{"command":{"description":"Shell command, run from the repository root.","type":"string","minLength":1},"needsServices":{"description":"True when the command needs services the operator runs (a local database, a queue). The plugin asks before running it.","type":"boolean"},"onFailure":{"description":"What a failure of this command before the audit means. record (default): the audit starts, and the command cannot count as a regression later. block: no audit starts until it passes.","enum":["record","block"]}}}};
const schema150 = {"type":"object","additionalProperties":false,"required":["model"],"properties":{"model":{"description":"A model alias or id that Claude Code accepts.","type":"string","minLength":1},"effort":{"enum":["low","medium","high","xhigh","max"]}}};
const func1 = Object.prototype.hasOwnProperty;
import func2 from "./runtime/ucs2length.mjs";
import func0 from "./runtime/equal.mjs";
const pattern16 = new RegExp("^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$", "u");
const pattern114 = new RegExp("^[^-\\s][^\\s]*$", "u");
const pattern119 = new RegExp("^[a-z0-9][a-z0-9-]{0,63}$", "u");

function validate37(data, {instancePath="", parentData, parentDataProperty, rootData=data, dynamicAnchors={}}={}){
/*# sourceURL="project-config.schema.json" */;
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
if(data.artifactRoot === undefined){
const err1 = {instancePath,schemaPath:"#/required",keyword:"required",params:{missingProperty: "artifactRoot"},message:"must have required property '"+"artifactRoot"+"'"};
if(vErrors === null){
vErrors = [err1];
}
else {
vErrors.push(err1);
}
errors++;
}
for(const key0 in data){
if(!(func1.call(schema139.properties, key0))){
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
if(data.$schema !== undefined){
if(typeof data.$schema !== "string"){
const err3 = {instancePath:instancePath+"/$schema",schemaPath:"#/properties/%24schema/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err3];
}
else {
vErrors.push(err3);
}
errors++;
}
}
if(data.schemaVersion !== undefined){
if(1 !== data.schemaVersion){
const err4 = {instancePath:instancePath+"/schemaVersion",schemaPath:"#/properties/schemaVersion/const",keyword:"const",params:{allowedValue: 1},message:"must be equal to constant"};
if(vErrors === null){
vErrors = [err4];
}
else {
vErrors.push(err4);
}
errors++;
}
}
if(data.artifactRoot !== undefined){
let data2 = data.artifactRoot;
if(typeof data2 === "string"){
if(func2(data2) < 1){
const err5 = {instancePath:instancePath+"/artifactRoot",schemaPath:"#/$defs/repositoryPath/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err5];
}
else {
vErrors.push(err5);
}
errors++;
}
if(!pattern16.test(data2)){
const err6 = {instancePath:instancePath+"/artifactRoot",schemaPath:"#/$defs/repositoryPath/pattern",keyword:"pattern",params:{pattern: "^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},message:"must match pattern \""+"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"+"\""};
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
const err7 = {instancePath:instancePath+"/artifactRoot",schemaPath:"#/$defs/repositoryPath/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err7];
}
else {
vErrors.push(err7);
}
errors++;
}
}
if(data.entryPoint !== undefined){
let data3 = data.entryPoint;
if(typeof data3 === "string"){
if(func2(data3) < 1){
const err8 = {instancePath:instancePath+"/entryPoint",schemaPath:"#/$defs/repositoryPath/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err8];
}
else {
vErrors.push(err8);
}
errors++;
}
if(!pattern16.test(data3)){
const err9 = {instancePath:instancePath+"/entryPoint",schemaPath:"#/$defs/repositoryPath/pattern",keyword:"pattern",params:{pattern: "^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},message:"must match pattern \""+"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"+"\""};
if(vErrors === null){
vErrors = [err9];
}
else {
vErrors.push(err9);
}
errors++;
}
}
else {
const err10 = {instancePath:instancePath+"/entryPoint",schemaPath:"#/$defs/repositoryPath/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err10];
}
else {
vErrors.push(err10);
}
errors++;
}
}
if(data.baseBranch !== undefined){
let data4 = data.baseBranch;
if(typeof data4 === "string"){
if(!pattern114.test(data4)){
const err11 = {instancePath:instancePath+"/baseBranch",schemaPath:"#/properties/baseBranch/pattern",keyword:"pattern",params:{pattern: "^[^-\\s][^\\s]*$"},message:"must match pattern \""+"^[^-\\s][^\\s]*$"+"\""};
if(vErrors === null){
vErrors = [err11];
}
else {
vErrors.push(err11);
}
errors++;
}
}
else {
const err12 = {instancePath:instancePath+"/baseBranch",schemaPath:"#/properties/baseBranch/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err12];
}
else {
vErrors.push(err12);
}
errors++;
}
}
if(data.conventions !== undefined){
let data5 = data.conventions;
if(Array.isArray(data5)){
const len0 = data5.length;
for(let i0=0; i0<len0; i0++){
let data6 = data5[i0];
if(typeof data6 === "string"){
if(func2(data6) < 1){
const err13 = {instancePath:instancePath+"/conventions/" + i0,schemaPath:"#/$defs/repositoryPath/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err13];
}
else {
vErrors.push(err13);
}
errors++;
}
if(!pattern16.test(data6)){
const err14 = {instancePath:instancePath+"/conventions/" + i0,schemaPath:"#/$defs/repositoryPath/pattern",keyword:"pattern",params:{pattern: "^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},message:"must match pattern \""+"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"+"\""};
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
const err15 = {instancePath:instancePath+"/conventions/" + i0,schemaPath:"#/$defs/repositoryPath/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err15];
}
else {
vErrors.push(err15);
}
errors++;
}
}
let i1 = data5.length;
let j0;
if(i1 > 1){
outer0:
for(;i1--;){
for(j0 = i1; j0--;){
if(func0(data5[i1], data5[j0])){
const err16 = {instancePath:instancePath+"/conventions",schemaPath:"#/properties/conventions/uniqueItems",keyword:"uniqueItems",params:{i: i1, j: j0},message:"must NOT have duplicate items (items ## "+j0+" and "+i1+" are identical)"};
if(vErrors === null){
vErrors = [err16];
}
else {
vErrors.push(err16);
}
errors++;
break outer0;
}
}
}
}
}
else {
const err17 = {instancePath:instancePath+"/conventions",schemaPath:"#/properties/conventions/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err17];
}
else {
vErrors.push(err17);
}
errors++;
}
}
if(data.exclude !== undefined){
let data7 = data.exclude;
if(Array.isArray(data7)){
const len1 = data7.length;
for(let i2=0; i2<len1; i2++){
let data8 = data7[i2];
if(data8 && typeof data8 == "object" && !Array.isArray(data8)){
if(data8.path === undefined){
const err18 = {instancePath:instancePath+"/exclude/" + i2,schemaPath:"#/properties/exclude/items/required",keyword:"required",params:{missingProperty: "path"},message:"must have required property '"+"path"+"'"};
if(vErrors === null){
vErrors = [err18];
}
else {
vErrors.push(err18);
}
errors++;
}
if(data8.reason === undefined){
const err19 = {instancePath:instancePath+"/exclude/" + i2,schemaPath:"#/properties/exclude/items/required",keyword:"required",params:{missingProperty: "reason"},message:"must have required property '"+"reason"+"'"};
if(vErrors === null){
vErrors = [err19];
}
else {
vErrors.push(err19);
}
errors++;
}
for(const key1 in data8){
if(!((key1 === "path") || (key1 === "reason"))){
const err20 = {instancePath:instancePath+"/exclude/" + i2,schemaPath:"#/properties/exclude/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key1},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err20];
}
else {
vErrors.push(err20);
}
errors++;
}
}
if(data8.path !== undefined){
let data9 = data8.path;
if(typeof data9 === "string"){
if(func2(data9) < 1){
const err21 = {instancePath:instancePath+"/exclude/" + i2+"/path",schemaPath:"#/$defs/repositoryPath/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err21];
}
else {
vErrors.push(err21);
}
errors++;
}
if(!pattern16.test(data9)){
const err22 = {instancePath:instancePath+"/exclude/" + i2+"/path",schemaPath:"#/$defs/repositoryPath/pattern",keyword:"pattern",params:{pattern: "^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},message:"must match pattern \""+"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"+"\""};
if(vErrors === null){
vErrors = [err22];
}
else {
vErrors.push(err22);
}
errors++;
}
}
else {
const err23 = {instancePath:instancePath+"/exclude/" + i2+"/path",schemaPath:"#/$defs/repositoryPath/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err23];
}
else {
vErrors.push(err23);
}
errors++;
}
}
if(data8.reason !== undefined){
let data10 = data8.reason;
if(typeof data10 === "string"){
if(func2(data10) < 1){
const err24 = {instancePath:instancePath+"/exclude/" + i2+"/reason",schemaPath:"#/properties/exclude/items/properties/reason/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err24];
}
else {
vErrors.push(err24);
}
errors++;
}
}
else {
const err25 = {instancePath:instancePath+"/exclude/" + i2+"/reason",schemaPath:"#/properties/exclude/items/properties/reason/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err25];
}
else {
vErrors.push(err25);
}
errors++;
}
}
}
else {
const err26 = {instancePath:instancePath+"/exclude/" + i2,schemaPath:"#/properties/exclude/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err26];
}
else {
vErrors.push(err26);
}
errors++;
}
}
}
else {
const err27 = {instancePath:instancePath+"/exclude",schemaPath:"#/properties/exclude/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err27];
}
else {
vErrors.push(err27);
}
errors++;
}
}
if(data.include !== undefined){
let data11 = data.include;
if(Array.isArray(data11)){
const len2 = data11.length;
for(let i3=0; i3<len2; i3++){
let data12 = data11[i3];
if(typeof data12 === "string"){
if(func2(data12) < 1){
const err28 = {instancePath:instancePath+"/include/" + i3,schemaPath:"#/$defs/repositoryPath/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err28];
}
else {
vErrors.push(err28);
}
errors++;
}
if(!pattern16.test(data12)){
const err29 = {instancePath:instancePath+"/include/" + i3,schemaPath:"#/$defs/repositoryPath/pattern",keyword:"pattern",params:{pattern: "^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},message:"must match pattern \""+"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"+"\""};
if(vErrors === null){
vErrors = [err29];
}
else {
vErrors.push(err29);
}
errors++;
}
}
else {
const err30 = {instancePath:instancePath+"/include/" + i3,schemaPath:"#/$defs/repositoryPath/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err30];
}
else {
vErrors.push(err30);
}
errors++;
}
}
let i4 = data11.length;
let j1;
if(i4 > 1){
outer1:
for(;i4--;){
for(j1 = i4; j1--;){
if(func0(data11[i4], data11[j1])){
const err31 = {instancePath:instancePath+"/include",schemaPath:"#/properties/include/uniqueItems",keyword:"uniqueItems",params:{i: i4, j: j1},message:"must NOT have duplicate items (items ## "+j1+" and "+i4+" are identical)"};
if(vErrors === null){
vErrors = [err31];
}
else {
vErrors.push(err31);
}
errors++;
break outer1;
}
}
}
}
}
else {
const err32 = {instancePath:instancePath+"/include",schemaPath:"#/properties/include/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err32];
}
else {
vErrors.push(err32);
}
errors++;
}
}
if(data.technologies !== undefined){
let data13 = data.technologies;
if(Array.isArray(data13)){
const len3 = data13.length;
for(let i5=0; i5<len3; i5++){
let data14 = data13[i5];
if(data14 && typeof data14 == "object" && !Array.isArray(data14)){
if(Object.keys(data14).length < 2){
const err33 = {instancePath:instancePath+"/technologies/" + i5,schemaPath:"#/properties/technologies/items/minProperties",keyword:"minProperties",params:{limit: 2},message:"must NOT have fewer than 2 properties"};
if(vErrors === null){
vErrors = [err33];
}
else {
vErrors.push(err33);
}
errors++;
}
if(data14.path === undefined){
const err34 = {instancePath:instancePath+"/technologies/" + i5,schemaPath:"#/properties/technologies/items/required",keyword:"required",params:{missingProperty: "path"},message:"must have required property '"+"path"+"'"};
if(vErrors === null){
vErrors = [err34];
}
else {
vErrors.push(err34);
}
errors++;
}
for(const key2 in data14){
if(!(((key2 === "path") || (key2 === "add")) || (key2 === "remove"))){
const err35 = {instancePath:instancePath+"/technologies/" + i5,schemaPath:"#/properties/technologies/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key2},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err35];
}
else {
vErrors.push(err35);
}
errors++;
}
}
if(data14.path !== undefined){
let data15 = data14.path;
if(typeof data15 === "string"){
if(func2(data15) < 1){
const err36 = {instancePath:instancePath+"/technologies/" + i5+"/path",schemaPath:"#/$defs/repositoryPath/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err36];
}
else {
vErrors.push(err36);
}
errors++;
}
if(!pattern16.test(data15)){
const err37 = {instancePath:instancePath+"/technologies/" + i5+"/path",schemaPath:"#/$defs/repositoryPath/pattern",keyword:"pattern",params:{pattern: "^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"},message:"must match pattern \""+"^(?![/~])(?![A-Za-z]:)(?![\\s\\S]*(?:^|/)\\.\\.(?:/|$))[^\\\\\\u0000-\\u001f]+$"+"\""};
if(vErrors === null){
vErrors = [err37];
}
else {
vErrors.push(err37);
}
errors++;
}
}
else {
const err38 = {instancePath:instancePath+"/technologies/" + i5+"/path",schemaPath:"#/$defs/repositoryPath/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err38];
}
else {
vErrors.push(err38);
}
errors++;
}
}
if(data14.add !== undefined){
let data16 = data14.add;
if(Array.isArray(data16)){
if(data16.length < 1){
const err39 = {instancePath:instancePath+"/technologies/" + i5+"/add",schemaPath:"#/$defs/technologyNames/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err39];
}
else {
vErrors.push(err39);
}
errors++;
}
const len4 = data16.length;
for(let i6=0; i6<len4; i6++){
let data17 = data16[i6];
if(typeof data17 === "string"){
if(!pattern119.test(data17)){
const err40 = {instancePath:instancePath+"/technologies/" + i5+"/add/" + i6,schemaPath:"#/$defs/technologyNames/items/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]{0,63}$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]{0,63}$"+"\""};
if(vErrors === null){
vErrors = [err40];
}
else {
vErrors.push(err40);
}
errors++;
}
}
else {
const err41 = {instancePath:instancePath+"/technologies/" + i5+"/add/" + i6,schemaPath:"#/$defs/technologyNames/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err41];
}
else {
vErrors.push(err41);
}
errors++;
}
}
let i7 = data16.length;
let j2;
if(i7 > 1){
const indices0 = {};
for(;i7--;){
let item0 = data16[i7];
if(typeof item0 !== "string"){
continue;
}
if(typeof indices0[item0] == "number"){
j2 = indices0[item0];
const err42 = {instancePath:instancePath+"/technologies/" + i5+"/add",schemaPath:"#/$defs/technologyNames/uniqueItems",keyword:"uniqueItems",params:{i: i7, j: j2},message:"must NOT have duplicate items (items ## "+j2+" and "+i7+" are identical)"};
if(vErrors === null){
vErrors = [err42];
}
else {
vErrors.push(err42);
}
errors++;
break;
}
indices0[item0] = i7;
}
}
}
else {
const err43 = {instancePath:instancePath+"/technologies/" + i5+"/add",schemaPath:"#/$defs/technologyNames/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err43];
}
else {
vErrors.push(err43);
}
errors++;
}
}
if(data14.remove !== undefined){
let data18 = data14.remove;
if(Array.isArray(data18)){
if(data18.length < 1){
const err44 = {instancePath:instancePath+"/technologies/" + i5+"/remove",schemaPath:"#/$defs/technologyNames/minItems",keyword:"minItems",params:{limit: 1},message:"must NOT have fewer than 1 items"};
if(vErrors === null){
vErrors = [err44];
}
else {
vErrors.push(err44);
}
errors++;
}
const len5 = data18.length;
for(let i8=0; i8<len5; i8++){
let data19 = data18[i8];
if(typeof data19 === "string"){
if(!pattern119.test(data19)){
const err45 = {instancePath:instancePath+"/technologies/" + i5+"/remove/" + i8,schemaPath:"#/$defs/technologyNames/items/pattern",keyword:"pattern",params:{pattern: "^[a-z0-9][a-z0-9-]{0,63}$"},message:"must match pattern \""+"^[a-z0-9][a-z0-9-]{0,63}$"+"\""};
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
const err46 = {instancePath:instancePath+"/technologies/" + i5+"/remove/" + i8,schemaPath:"#/$defs/technologyNames/items/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err46];
}
else {
vErrors.push(err46);
}
errors++;
}
}
let i9 = data18.length;
let j3;
if(i9 > 1){
const indices1 = {};
for(;i9--;){
let item1 = data18[i9];
if(typeof item1 !== "string"){
continue;
}
if(typeof indices1[item1] == "number"){
j3 = indices1[item1];
const err47 = {instancePath:instancePath+"/technologies/" + i5+"/remove",schemaPath:"#/$defs/technologyNames/uniqueItems",keyword:"uniqueItems",params:{i: i9, j: j3},message:"must NOT have duplicate items (items ## "+j3+" and "+i9+" are identical)"};
if(vErrors === null){
vErrors = [err47];
}
else {
vErrors.push(err47);
}
errors++;
break;
}
indices1[item1] = i9;
}
}
}
else {
const err48 = {instancePath:instancePath+"/technologies/" + i5+"/remove",schemaPath:"#/$defs/technologyNames/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err48];
}
else {
vErrors.push(err48);
}
errors++;
}
}
}
else {
const err49 = {instancePath:instancePath+"/technologies/" + i5,schemaPath:"#/properties/technologies/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err49];
}
else {
vErrors.push(err49);
}
errors++;
}
}
}
else {
const err50 = {instancePath:instancePath+"/technologies",schemaPath:"#/properties/technologies/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err50];
}
else {
vErrors.push(err50);
}
errors++;
}
}
if(data.partition !== undefined){
let data20 = data.partition;
if(data20 && typeof data20 == "object" && !Array.isArray(data20)){
for(const key3 in data20){
if(!((key3 === "maxFiles") || (key3 === "maxBytes"))){
const err51 = {instancePath:instancePath+"/partition",schemaPath:"#/properties/partition/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key3},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err51];
}
else {
vErrors.push(err51);
}
errors++;
}
}
if(data20.maxFiles !== undefined){
let data21 = data20.maxFiles;
if(!(((typeof data21 == "number") && (!(data21 % 1) && !isNaN(data21))) && (isFinite(data21)))){
const err52 = {instancePath:instancePath+"/partition/maxFiles",schemaPath:"#/properties/partition/properties/maxFiles/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err52];
}
else {
vErrors.push(err52);
}
errors++;
}
if((typeof data21 == "number") && (isFinite(data21))){
if(data21 < 1 || isNaN(data21)){
const err53 = {instancePath:instancePath+"/partition/maxFiles",schemaPath:"#/properties/partition/properties/maxFiles/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
if(data20.maxBytes !== undefined){
let data22 = data20.maxBytes;
if(!(((typeof data22 == "number") && (!(data22 % 1) && !isNaN(data22))) && (isFinite(data22)))){
const err54 = {instancePath:instancePath+"/partition/maxBytes",schemaPath:"#/properties/partition/properties/maxBytes/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err54];
}
else {
vErrors.push(err54);
}
errors++;
}
if((typeof data22 == "number") && (isFinite(data22))){
if(data22 < 1 || isNaN(data22)){
const err55 = {instancePath:instancePath+"/partition/maxBytes",schemaPath:"#/properties/partition/properties/maxBytes/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
}
else {
const err56 = {instancePath:instancePath+"/partition",schemaPath:"#/properties/partition/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err56];
}
else {
vErrors.push(err56);
}
errors++;
}
}
if(data.waveSize !== undefined){
let data23 = data.waveSize;
if(!(((typeof data23 == "number") && (!(data23 % 1) && !isNaN(data23))) && (isFinite(data23)))){
const err57 = {instancePath:instancePath+"/waveSize",schemaPath:"#/properties/waveSize/type",keyword:"type",params:{type: "integer"},message:"must be integer"};
if(vErrors === null){
vErrors = [err57];
}
else {
vErrors.push(err57);
}
errors++;
}
if((typeof data23 == "number") && (isFinite(data23))){
if(data23 > 20 || isNaN(data23)){
const err58 = {instancePath:instancePath+"/waveSize",schemaPath:"#/properties/waveSize/maximum",keyword:"maximum",params:{comparison: "<=", limit: 20},message:"must be <= 20"};
if(vErrors === null){
vErrors = [err58];
}
else {
vErrors.push(err58);
}
errors++;
}
if(data23 < 1 || isNaN(data23)){
const err59 = {instancePath:instancePath+"/waveSize",schemaPath:"#/properties/waveSize/minimum",keyword:"minimum",params:{comparison: ">=", limit: 1},message:"must be >= 1"};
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
if(data.checks !== undefined){
let data24 = data.checks;
if(data24 && typeof data24 == "object" && !Array.isArray(data24)){
for(const key4 in data24){
if(!((key4 === "impacted") || (key4 === "full"))){
const err60 = {instancePath:instancePath+"/checks",schemaPath:"#/properties/checks/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key4},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err60];
}
else {
vErrors.push(err60);
}
errors++;
}
}
if(data24.impacted !== undefined){
let data25 = data24.impacted;
if(Array.isArray(data25)){
const len6 = data25.length;
for(let i10=0; i10<len6; i10++){
let data26 = data25[i10];
if(data26 && typeof data26 == "object" && !Array.isArray(data26)){
if(data26.command === undefined){
const err61 = {instancePath:instancePath+"/checks/impacted/" + i10,schemaPath:"#/$defs/checkList/items/required",keyword:"required",params:{missingProperty: "command"},message:"must have required property '"+"command"+"'"};
if(vErrors === null){
vErrors = [err61];
}
else {
vErrors.push(err61);
}
errors++;
}
for(const key5 in data26){
if(!(((key5 === "command") || (key5 === "needsServices")) || (key5 === "onFailure"))){
const err62 = {instancePath:instancePath+"/checks/impacted/" + i10,schemaPath:"#/$defs/checkList/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key5},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err62];
}
else {
vErrors.push(err62);
}
errors++;
}
}
if(data26.command !== undefined){
let data27 = data26.command;
if(typeof data27 === "string"){
if(func2(data27) < 1){
const err63 = {instancePath:instancePath+"/checks/impacted/" + i10+"/command",schemaPath:"#/$defs/checkList/items/properties/command/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err63];
}
else {
vErrors.push(err63);
}
errors++;
}
}
else {
const err64 = {instancePath:instancePath+"/checks/impacted/" + i10+"/command",schemaPath:"#/$defs/checkList/items/properties/command/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err64];
}
else {
vErrors.push(err64);
}
errors++;
}
}
if(data26.needsServices !== undefined){
if(typeof data26.needsServices !== "boolean"){
const err65 = {instancePath:instancePath+"/checks/impacted/" + i10+"/needsServices",schemaPath:"#/$defs/checkList/items/properties/needsServices/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err65];
}
else {
vErrors.push(err65);
}
errors++;
}
}
if(data26.onFailure !== undefined){
let data29 = data26.onFailure;
if(!((data29 === "record") || (data29 === "block"))){
const err66 = {instancePath:instancePath+"/checks/impacted/" + i10+"/onFailure",schemaPath:"#/$defs/checkList/items/properties/onFailure/enum",keyword:"enum",params:{allowedValues: schema148.items.properties.onFailure.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err66];
}
else {
vErrors.push(err66);
}
errors++;
}
}
}
else {
const err67 = {instancePath:instancePath+"/checks/impacted/" + i10,schemaPath:"#/$defs/checkList/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err67];
}
else {
vErrors.push(err67);
}
errors++;
}
}
}
else {
const err68 = {instancePath:instancePath+"/checks/impacted",schemaPath:"#/$defs/checkList/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err68];
}
else {
vErrors.push(err68);
}
errors++;
}
}
if(data24.full !== undefined){
let data30 = data24.full;
if(Array.isArray(data30)){
const len7 = data30.length;
for(let i11=0; i11<len7; i11++){
let data31 = data30[i11];
if(data31 && typeof data31 == "object" && !Array.isArray(data31)){
if(data31.command === undefined){
const err69 = {instancePath:instancePath+"/checks/full/" + i11,schemaPath:"#/$defs/checkList/items/required",keyword:"required",params:{missingProperty: "command"},message:"must have required property '"+"command"+"'"};
if(vErrors === null){
vErrors = [err69];
}
else {
vErrors.push(err69);
}
errors++;
}
for(const key6 in data31){
if(!(((key6 === "command") || (key6 === "needsServices")) || (key6 === "onFailure"))){
const err70 = {instancePath:instancePath+"/checks/full/" + i11,schemaPath:"#/$defs/checkList/items/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key6},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err70];
}
else {
vErrors.push(err70);
}
errors++;
}
}
if(data31.command !== undefined){
let data32 = data31.command;
if(typeof data32 === "string"){
if(func2(data32) < 1){
const err71 = {instancePath:instancePath+"/checks/full/" + i11+"/command",schemaPath:"#/$defs/checkList/items/properties/command/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err71];
}
else {
vErrors.push(err71);
}
errors++;
}
}
else {
const err72 = {instancePath:instancePath+"/checks/full/" + i11+"/command",schemaPath:"#/$defs/checkList/items/properties/command/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err72];
}
else {
vErrors.push(err72);
}
errors++;
}
}
if(data31.needsServices !== undefined){
if(typeof data31.needsServices !== "boolean"){
const err73 = {instancePath:instancePath+"/checks/full/" + i11+"/needsServices",schemaPath:"#/$defs/checkList/items/properties/needsServices/type",keyword:"type",params:{type: "boolean"},message:"must be boolean"};
if(vErrors === null){
vErrors = [err73];
}
else {
vErrors.push(err73);
}
errors++;
}
}
if(data31.onFailure !== undefined){
let data34 = data31.onFailure;
if(!((data34 === "record") || (data34 === "block"))){
const err74 = {instancePath:instancePath+"/checks/full/" + i11+"/onFailure",schemaPath:"#/$defs/checkList/items/properties/onFailure/enum",keyword:"enum",params:{allowedValues: schema148.items.properties.onFailure.enum},message:"must be equal to one of the allowed values"};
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
const err75 = {instancePath:instancePath+"/checks/full/" + i11,schemaPath:"#/$defs/checkList/items/type",keyword:"type",params:{type: "object"},message:"must be object"};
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
const err76 = {instancePath:instancePath+"/checks/full",schemaPath:"#/$defs/checkList/type",keyword:"type",params:{type: "array"},message:"must be array"};
if(vErrors === null){
vErrors = [err76];
}
else {
vErrors.push(err76);
}
errors++;
}
}
}
else {
const err77 = {instancePath:instancePath+"/checks",schemaPath:"#/properties/checks/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err77];
}
else {
vErrors.push(err77);
}
errors++;
}
}
if(data.models !== undefined){
let data35 = data.models;
if(data35 && typeof data35 == "object" && !Array.isArray(data35)){
for(const key7 in data35){
if(!((((((key7 === "specialist") || (key7 === "reviewer")) || (key7 === "architect")) || (key7 === "implementer")) || (key7 === "verifier")) || (key7 === "decider"))){
const err78 = {instancePath:instancePath+"/models",schemaPath:"#/properties/models/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key7},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err78];
}
else {
vErrors.push(err78);
}
errors++;
}
}
if(data35.specialist !== undefined){
let data36 = data35.specialist;
if(data36 && typeof data36 == "object" && !Array.isArray(data36)){
if(data36.model === undefined){
const err79 = {instancePath:instancePath+"/models/specialist",schemaPath:"#/$defs/modelChoice/required",keyword:"required",params:{missingProperty: "model"},message:"must have required property '"+"model"+"'"};
if(vErrors === null){
vErrors = [err79];
}
else {
vErrors.push(err79);
}
errors++;
}
for(const key8 in data36){
if(!((key8 === "model") || (key8 === "effort"))){
const err80 = {instancePath:instancePath+"/models/specialist",schemaPath:"#/$defs/modelChoice/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key8},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err80];
}
else {
vErrors.push(err80);
}
errors++;
}
}
if(data36.model !== undefined){
let data37 = data36.model;
if(typeof data37 === "string"){
if(func2(data37) < 1){
const err81 = {instancePath:instancePath+"/models/specialist/model",schemaPath:"#/$defs/modelChoice/properties/model/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err81];
}
else {
vErrors.push(err81);
}
errors++;
}
}
else {
const err82 = {instancePath:instancePath+"/models/specialist/model",schemaPath:"#/$defs/modelChoice/properties/model/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err82];
}
else {
vErrors.push(err82);
}
errors++;
}
}
if(data36.effort !== undefined){
let data38 = data36.effort;
if(!(((((data38 === "low") || (data38 === "medium")) || (data38 === "high")) || (data38 === "xhigh")) || (data38 === "max"))){
const err83 = {instancePath:instancePath+"/models/specialist/effort",schemaPath:"#/$defs/modelChoice/properties/effort/enum",keyword:"enum",params:{allowedValues: schema150.properties.effort.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err83];
}
else {
vErrors.push(err83);
}
errors++;
}
}
}
else {
const err84 = {instancePath:instancePath+"/models/specialist",schemaPath:"#/$defs/modelChoice/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err84];
}
else {
vErrors.push(err84);
}
errors++;
}
}
if(data35.reviewer !== undefined){
let data39 = data35.reviewer;
if(data39 && typeof data39 == "object" && !Array.isArray(data39)){
if(data39.model === undefined){
const err85 = {instancePath:instancePath+"/models/reviewer",schemaPath:"#/$defs/modelChoice/required",keyword:"required",params:{missingProperty: "model"},message:"must have required property '"+"model"+"'"};
if(vErrors === null){
vErrors = [err85];
}
else {
vErrors.push(err85);
}
errors++;
}
for(const key9 in data39){
if(!((key9 === "model") || (key9 === "effort"))){
const err86 = {instancePath:instancePath+"/models/reviewer",schemaPath:"#/$defs/modelChoice/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key9},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err86];
}
else {
vErrors.push(err86);
}
errors++;
}
}
if(data39.model !== undefined){
let data40 = data39.model;
if(typeof data40 === "string"){
if(func2(data40) < 1){
const err87 = {instancePath:instancePath+"/models/reviewer/model",schemaPath:"#/$defs/modelChoice/properties/model/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err87];
}
else {
vErrors.push(err87);
}
errors++;
}
}
else {
const err88 = {instancePath:instancePath+"/models/reviewer/model",schemaPath:"#/$defs/modelChoice/properties/model/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err88];
}
else {
vErrors.push(err88);
}
errors++;
}
}
if(data39.effort !== undefined){
let data41 = data39.effort;
if(!(((((data41 === "low") || (data41 === "medium")) || (data41 === "high")) || (data41 === "xhigh")) || (data41 === "max"))){
const err89 = {instancePath:instancePath+"/models/reviewer/effort",schemaPath:"#/$defs/modelChoice/properties/effort/enum",keyword:"enum",params:{allowedValues: schema150.properties.effort.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err89];
}
else {
vErrors.push(err89);
}
errors++;
}
}
}
else {
const err90 = {instancePath:instancePath+"/models/reviewer",schemaPath:"#/$defs/modelChoice/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err90];
}
else {
vErrors.push(err90);
}
errors++;
}
}
if(data35.architect !== undefined){
let data42 = data35.architect;
if(data42 && typeof data42 == "object" && !Array.isArray(data42)){
if(data42.model === undefined){
const err91 = {instancePath:instancePath+"/models/architect",schemaPath:"#/$defs/modelChoice/required",keyword:"required",params:{missingProperty: "model"},message:"must have required property '"+"model"+"'"};
if(vErrors === null){
vErrors = [err91];
}
else {
vErrors.push(err91);
}
errors++;
}
for(const key10 in data42){
if(!((key10 === "model") || (key10 === "effort"))){
const err92 = {instancePath:instancePath+"/models/architect",schemaPath:"#/$defs/modelChoice/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key10},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err92];
}
else {
vErrors.push(err92);
}
errors++;
}
}
if(data42.model !== undefined){
let data43 = data42.model;
if(typeof data43 === "string"){
if(func2(data43) < 1){
const err93 = {instancePath:instancePath+"/models/architect/model",schemaPath:"#/$defs/modelChoice/properties/model/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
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
const err94 = {instancePath:instancePath+"/models/architect/model",schemaPath:"#/$defs/modelChoice/properties/model/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err94];
}
else {
vErrors.push(err94);
}
errors++;
}
}
if(data42.effort !== undefined){
let data44 = data42.effort;
if(!(((((data44 === "low") || (data44 === "medium")) || (data44 === "high")) || (data44 === "xhigh")) || (data44 === "max"))){
const err95 = {instancePath:instancePath+"/models/architect/effort",schemaPath:"#/$defs/modelChoice/properties/effort/enum",keyword:"enum",params:{allowedValues: schema150.properties.effort.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err95];
}
else {
vErrors.push(err95);
}
errors++;
}
}
}
else {
const err96 = {instancePath:instancePath+"/models/architect",schemaPath:"#/$defs/modelChoice/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err96];
}
else {
vErrors.push(err96);
}
errors++;
}
}
if(data35.implementer !== undefined){
let data45 = data35.implementer;
if(data45 && typeof data45 == "object" && !Array.isArray(data45)){
if(data45.model === undefined){
const err97 = {instancePath:instancePath+"/models/implementer",schemaPath:"#/$defs/modelChoice/required",keyword:"required",params:{missingProperty: "model"},message:"must have required property '"+"model"+"'"};
if(vErrors === null){
vErrors = [err97];
}
else {
vErrors.push(err97);
}
errors++;
}
for(const key11 in data45){
if(!((key11 === "model") || (key11 === "effort"))){
const err98 = {instancePath:instancePath+"/models/implementer",schemaPath:"#/$defs/modelChoice/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key11},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err98];
}
else {
vErrors.push(err98);
}
errors++;
}
}
if(data45.model !== undefined){
let data46 = data45.model;
if(typeof data46 === "string"){
if(func2(data46) < 1){
const err99 = {instancePath:instancePath+"/models/implementer/model",schemaPath:"#/$defs/modelChoice/properties/model/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err99];
}
else {
vErrors.push(err99);
}
errors++;
}
}
else {
const err100 = {instancePath:instancePath+"/models/implementer/model",schemaPath:"#/$defs/modelChoice/properties/model/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err100];
}
else {
vErrors.push(err100);
}
errors++;
}
}
if(data45.effort !== undefined){
let data47 = data45.effort;
if(!(((((data47 === "low") || (data47 === "medium")) || (data47 === "high")) || (data47 === "xhigh")) || (data47 === "max"))){
const err101 = {instancePath:instancePath+"/models/implementer/effort",schemaPath:"#/$defs/modelChoice/properties/effort/enum",keyword:"enum",params:{allowedValues: schema150.properties.effort.enum},message:"must be equal to one of the allowed values"};
if(vErrors === null){
vErrors = [err101];
}
else {
vErrors.push(err101);
}
errors++;
}
}
}
else {
const err102 = {instancePath:instancePath+"/models/implementer",schemaPath:"#/$defs/modelChoice/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err102];
}
else {
vErrors.push(err102);
}
errors++;
}
}
if(data35.verifier !== undefined){
let data48 = data35.verifier;
if(data48 && typeof data48 == "object" && !Array.isArray(data48)){
if(data48.model === undefined){
const err103 = {instancePath:instancePath+"/models/verifier",schemaPath:"#/$defs/modelChoice/required",keyword:"required",params:{missingProperty: "model"},message:"must have required property '"+"model"+"'"};
if(vErrors === null){
vErrors = [err103];
}
else {
vErrors.push(err103);
}
errors++;
}
for(const key12 in data48){
if(!((key12 === "model") || (key12 === "effort"))){
const err104 = {instancePath:instancePath+"/models/verifier",schemaPath:"#/$defs/modelChoice/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key12},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err104];
}
else {
vErrors.push(err104);
}
errors++;
}
}
if(data48.model !== undefined){
let data49 = data48.model;
if(typeof data49 === "string"){
if(func2(data49) < 1){
const err105 = {instancePath:instancePath+"/models/verifier/model",schemaPath:"#/$defs/modelChoice/properties/model/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err105];
}
else {
vErrors.push(err105);
}
errors++;
}
}
else {
const err106 = {instancePath:instancePath+"/models/verifier/model",schemaPath:"#/$defs/modelChoice/properties/model/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err106];
}
else {
vErrors.push(err106);
}
errors++;
}
}
if(data48.effort !== undefined){
let data50 = data48.effort;
if(!(((((data50 === "low") || (data50 === "medium")) || (data50 === "high")) || (data50 === "xhigh")) || (data50 === "max"))){
const err107 = {instancePath:instancePath+"/models/verifier/effort",schemaPath:"#/$defs/modelChoice/properties/effort/enum",keyword:"enum",params:{allowedValues: schema150.properties.effort.enum},message:"must be equal to one of the allowed values"};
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
const err108 = {instancePath:instancePath+"/models/verifier",schemaPath:"#/$defs/modelChoice/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err108];
}
else {
vErrors.push(err108);
}
errors++;
}
}
if(data35.decider !== undefined){
let data51 = data35.decider;
if(data51 && typeof data51 == "object" && !Array.isArray(data51)){
if(data51.model === undefined){
const err109 = {instancePath:instancePath+"/models/decider",schemaPath:"#/$defs/modelChoice/required",keyword:"required",params:{missingProperty: "model"},message:"must have required property '"+"model"+"'"};
if(vErrors === null){
vErrors = [err109];
}
else {
vErrors.push(err109);
}
errors++;
}
for(const key13 in data51){
if(!((key13 === "model") || (key13 === "effort"))){
const err110 = {instancePath:instancePath+"/models/decider",schemaPath:"#/$defs/modelChoice/additionalProperties",keyword:"additionalProperties",params:{additionalProperty: key13},message:"must NOT have additional properties"};
if(vErrors === null){
vErrors = [err110];
}
else {
vErrors.push(err110);
}
errors++;
}
}
if(data51.model !== undefined){
let data52 = data51.model;
if(typeof data52 === "string"){
if(func2(data52) < 1){
const err111 = {instancePath:instancePath+"/models/decider/model",schemaPath:"#/$defs/modelChoice/properties/model/minLength",keyword:"minLength",params:{limit: 1},message:"must NOT have fewer than 1 characters"};
if(vErrors === null){
vErrors = [err111];
}
else {
vErrors.push(err111);
}
errors++;
}
}
else {
const err112 = {instancePath:instancePath+"/models/decider/model",schemaPath:"#/$defs/modelChoice/properties/model/type",keyword:"type",params:{type: "string"},message:"must be string"};
if(vErrors === null){
vErrors = [err112];
}
else {
vErrors.push(err112);
}
errors++;
}
}
if(data51.effort !== undefined){
let data53 = data51.effort;
if(!(((((data53 === "low") || (data53 === "medium")) || (data53 === "high")) || (data53 === "xhigh")) || (data53 === "max"))){
const err113 = {instancePath:instancePath+"/models/decider/effort",schemaPath:"#/$defs/modelChoice/properties/effort/enum",keyword:"enum",params:{allowedValues: schema150.properties.effort.enum},message:"must be equal to one of the allowed values"};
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
const err114 = {instancePath:instancePath+"/models/decider",schemaPath:"#/$defs/modelChoice/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err114];
}
else {
vErrors.push(err114);
}
errors++;
}
}
}
else {
const err115 = {instancePath:instancePath+"/models",schemaPath:"#/properties/models/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err115];
}
else {
vErrors.push(err115);
}
errors++;
}
}
}
else {
const err116 = {instancePath,schemaPath:"#/type",keyword:"type",params:{type: "object"},message:"must be object"};
if(vErrors === null){
vErrors = [err116];
}
else {
vErrors.push(err116);
}
errors++;
}
validate37.errors = vErrors;
return errors === 0;
}
validate37.evaluated = {"props":true,"dynamicProps":false,"dynamicItems":false};

