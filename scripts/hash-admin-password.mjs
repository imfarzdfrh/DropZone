import { randomBytes, scrypt as scryptCb } from 'node:crypto';
import { promisify } from 'node:util';
let password = '';
for await (const chunk of process.stdin) password += chunk.toString();
password = password.trimEnd();
if (password.length < 14 || password.length > 256) throw Error('Pipe a password of 14-256 characters to stdin');
const salt = randomBytes(24).toString('hex');
const result = await promisify(scryptCb)(password, salt, 64);
console.log('scrypt:' + salt + ':' + result.toString('hex'));
