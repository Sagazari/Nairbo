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
