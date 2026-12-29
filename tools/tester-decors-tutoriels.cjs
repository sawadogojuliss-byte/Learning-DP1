'use strict';
const assert = require('node:assert/strict');
const decors = require('../js/services/tutoriel-decors.js');
const ids = Array.from({length: 200}, (_, i) => 'video-' + i);
const affectations = decors.attribuer(ids, []);
assert.equal(new Set(affectations.map(x => x.numero)).size, ids.length);
assert.equal(new Set(affectations.map(x => decors.style(x.numero).image)).size, ids.length);
assert.deepEqual(decors.attribuer(ids.slice().reverse(), []), affectations);
const avant = decors.pourId('video-3', affectations);
const nouveau = decors.attribuer(['video-3', 'aaa-nouvelle'], affectations);
assert.deepEqual(decors.pourId('video-3', nouveau), avant);
assert.deepEqual(decors.attribuer(['video-3'], nouveau), nouveau, 'conserver les anciens numéros réservés');
assert.match(decors.style(4).image, /#923e68/); // rose
assert.match(decors.style(5).image, /#644b8c/); // violet
assert.throws(() => decors.attribuer(['x','x'], []), /duplique/);
assert.throws(() => decors.attribuer([], [{id:'a',numero:0},{id:'b',numero:0}]), /duplique/);
assert.throws(() => decors.pourId('absente', []), /decor-manquant/);
assert.throws(() => decors.style(-1), /invalide/);
assert.throws(() => decors.style(14400), /invalide/);
assert.equal(new Set(Array.from({length:14400}, (_, i) => decors.style(i).image)).size, 14400);
assert.throws(() => decors.style('1; color:red'), /invalide/);
console.log('Décors : 200 affectations, variations, rose et violet, stabilité et validation : OK.');
