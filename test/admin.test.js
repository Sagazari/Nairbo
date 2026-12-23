'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createUsers } = require('../src/users');
const { createAdminStore } = require('../src/admin');

test('Setup Admin: Super Admin protegido, permissões delegadas no servidor, selo e banimento', () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nairbo-admin-'));
  try {
    const users=createUsers(dir);
    const superUser=users.create({name:'Super',email:'guein1488@gmail.com',emailVerified:true});
    const delegated=users.create({name:'Delegado',email:'delegado@example.com',emailVerified:true});
    const member=users.create({name:'Membro',email:'membro@example.com',emailVerified:true});
    const admin=createAdminStore(dir,users);
    assert.equal(admin.isSuper(superUser),true);
    assert.equal(admin.snapshot(superUser).allowed,true);
    assert.equal(admin.act(superUser,{action:'grant_admin',userId:delegated.id,permissions:['users.read','users.verify']}).status,200);
    assert.equal(admin.isAdmin(delegated),true);
    assert.equal(admin.act(delegated,{action:'grant_admin',userId:member.id,permissions:['users.ban']}).status,403);
    assert.equal(admin.act(delegated,{action:'ban',userId:superUser.id}).status,403);
    assert.equal(admin.act(superUser,{action:'verify',userId:member.id}).status,200);
    assert.equal(admin.isVerified(member),true);
    assert.equal(admin.act(superUser,{action:'ban',userId:member.id}).status,200);
    assert.equal(admin.isBanned(member),true);
    assert.equal(admin.act(superUser,{action:'revoke_admin',userId:superUser.id}).status,403);
    superUser.email='changed@example.com';users.save(superUser);
    assert.equal(admin.isSuper(superUser),true);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});


test('Setup Admin: banimento informa motivo, prazo e permite revisão por desbanimento', () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nairbo-ban-info-'));
  try {
    const users=createUsers(dir);
    const root=users.create({name:'Root',email:'guein1488@gmail.com',emailVerified:true});
    const member=users.create({name:'Membro'});
    const admin=createAdminStore(dir,users);
    const result=admin.act(root,{action:'ban',userId:member.id,reason:'Tentativa de fraude',durationDays:7});
    assert.equal(result.status,200);
    const info=admin.banInfo(member);
    assert.equal(info.active,true);
    assert.equal(info.reason,'Tentativa de fraude');
    assert.equal(info.permanent,false);
    assert.ok(info.banUntil>Date.now());
    assert.equal(admin.isBanned(member),true);
    assert.equal(admin.act(root,{action:'unban',userId:member.id}).status,200);
    assert.equal(admin.isBanned(member),false);
    assert.equal(admin.banInfo(member).reason,'');
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test('Setup Admin: comprovante Pix é privado e a aprovação libera o plano por 30 dias', () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nairbo-pix-'));
  try {
    const users=createUsers(dir);
    const adminUser=users.create({name:'Super',email:'guein1488@gmail.com',emailVerified:true});
    const buyer=users.create({name:'Comprador',email:'buyer@example.com',emailVerified:true});
    const admin=createAdminStore(dir,users);
    const data=Buffer.from('%PDF-1.4 comprovante de teste').toString('base64');
    const submitted=admin.submitPaymentProof(buyer,{plan:'enterprise',mimeType:'application/pdf',data,filename:'pix.pdf',amount:'199.90'});
    assert.equal(submitted.status,201);
    const snapshot=admin.snapshot(adminUser);
    assert.equal(snapshot.paymentProofs[0].status,'pending');
    assert.equal(admin.paymentProof(adminUser,submitted.id).mimeType,'application/pdf');
    assert.equal(admin.act(adminUser,{action:'payment_proof_approve',proofId:submitted.id,userId:buyer.id}).status,200);
    assert.equal(admin.planInfo(buyer).plan,'enterprise');
    assert.equal(admin.isPremium(buyer),true);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
