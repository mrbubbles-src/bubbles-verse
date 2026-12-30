import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Create a short-lived root and a separate loopback certificate in a disposable directory. */
export async function loopbackTls(cwd) {
  const openssl = (...args) =>
    execFileSync('openssl', args, { cwd, stdio: ['ignore', 'ignore', 'pipe'] });
  const request = ['req', '-new', '-newkey', 'rsa:2048', '-nodes'];
  await writeFile(
    join(cwd, 'ca.cnf'),
    [
      '[req]',
      'distinguished_name=subject',
      'x509_extensions=ext',
      '[subject]',
      '[ext]',
      'basicConstraints=critical,CA:TRUE',
      'keyUsage=critical,keyCertSign,cRLSign',
    ].join('\n')
  );
  await writeFile(
    join(cwd, 'server.cnf'),
    [
      'subjectAltName=IP:127.0.0.1',
      'basicConstraints=critical,CA:FALSE',
      'extendedKeyUsage=serverAuth',
    ].join('\n')
  );
  openssl(
    ...request,
    '-config',
    'ca.cnf',
    '-x509',
    '-days',
    '1',
    '-subj',
    '/CN=Vault Test CA',
    '-keyout',
    'ca.key',
    '-out',
    'ca.pem'
  );
  openssl(
    ...request,
    '-subj',
    '/CN=127.0.0.1',
    '-keyout',
    'endpoint.key',
    '-out',
    'endpoint.csr'
  );
  openssl(
    'x509',
    '-req',
    '-days',
    '1',
    '-in',
    'endpoint.csr',
    '-CA',
    'ca.pem',
    '-CAkey',
    'ca.key',
    '-CAcreateserial',
    '-extfile',
    'server.cnf',
    '-out',
    'endpoint.pem'
  );
  return {
    certFile: join(cwd, 'ca.pem'),
    tls: {
      key: await readFile(join(cwd, 'endpoint.key')),
      cert: await readFile(join(cwd, 'endpoint.pem')),
    },
  };
}
