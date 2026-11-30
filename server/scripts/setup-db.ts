import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const serverRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const envPath = join(serverRoot, '.env')
const examplePath = join(serverRoot, '.env.example')
const dataDir = join(serverRoot, '.data', 'postgres')
const logFile = join(serverRoot, '.data', 'postgres.log')
const passwordFile = join(serverRoot, '.data', 'pwfile')
const localPort = 5433
const dbUser = 'trainmate'
const dbName = 'trainmate'
const dbPassword = 'trainmate'

const args = new Set(process.argv.slice(2))
const shouldStop = args.has('--stop')
const startOnly = args.has('--start')

function run(command: string, commandArgs: string[], options: { cwd?: string; env?: NodeJS.ProcessEnv; input?: string; shell?: boolean } = {}) {
  return spawnSync(command, commandArgs, {
    cwd: options.cwd ?? serverRoot,
    env: options.env,
    encoding: 'utf8',
    input: options.input,
    windowsHide: true,
    shell: options.shell ?? false,
  })
}

function mustOk(result: ReturnType<typeof spawnSync>, fallback: string) {
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error((result.stderr || result.stdout || fallback).toString().trim() || fallback)
  return result
}

function ensureEnvFile(): string {
  if (!existsSync(envPath)) {
    if (!existsSync(examplePath)) throw new Error(`Missing ${examplePath}`)
    const accessSecret = randomBytes(48).toString('base64url')
    const refreshSecret = randomBytes(48).toString('base64url')
    const contents = readFileSync(examplePath, 'utf8')
      .replace(/JWT_ACCESS_SECRET=.*/u, `JWT_ACCESS_SECRET=${accessSecret}`)
      .replace(/JWT_REFRESH_SECRET=.*/u, `JWT_REFRESH_SECRET=${refreshSecret}`)
    writeFileSync(envPath, contents, { encoding: 'utf8' })
    console.log(`Created ${envPath}`)
  }
  return readFileSync(envPath, 'utf8')
}

function upsertEnvValue(contents: string, key: string, value: string): string {
  const pattern = new RegExp(`^${key}=.*$`, 'm')
  if (pattern.test(contents)) return contents.replace(pattern, `${key}=${value}`)
  return `${contents.trimEnd()}\n${key}=${value}\n`
}

function findPostgresBin(): string | null {
  const fromEnv = process.env.PGBIN?.trim()
  if (fromEnv && existsSync(join(fromEnv, 'pg_ctl.exe'))) return fromEnv

  const versions = ['17', '16', '15', '14']
  for (const version of versions) {
    const candidate = `C:\\Program Files\\PostgreSQL\\${version}\\bin`
    if (existsSync(join(candidate, 'pg_ctl.exe'))) return candidate
  }
  return null
}

function quoteConn(port: number): string {
  return `postgresql://${dbUser}:${dbPassword}@127.0.0.1:${port}/${dbName}?schema=public`
}

function psql(bin: string, port: number, database: string, sql: string) {
  return run(join(bin, 'psql.exe'), [
    '-h', '127.0.0.1',
    '-p', String(port),
    '-U', dbUser,
    '-d', database,
    '-c', sql,
  ], { env: { ...process.env, PGPASSWORD: dbPassword, PGCONNECT_TIMEOUT: '3' } })
}

function canConnect(bin: string, port: number, database = dbName): boolean {
  return psql(bin, port, database, 'SELECT 1;').status === 0
}

function ensureDatabase(bin: string, port: number) {
  if (canConnect(bin, port)) return
  if (!canConnect(bin, port, 'postgres')) {
    throw new Error(`Cannot log in to PostgreSQL on port ${port} as ${dbUser}`)
  }
  const created = psql(bin, port, 'postgres', `CREATE DATABASE ${dbName};`)
  mustOk(created, `failed to create database ${dbName}`)
  console.log(`Created database ${dbName}.`)
}

function dockerAvailable(): boolean {
  const result = run(process.platform === 'win32' ? 'docker.exe' : 'docker', ['compose', 'version'])
  return !result.error && result.status === 0
}

function startDockerPostgres() {
  const composeFile = resolve(serverRoot, '..', 'docker-compose.yml')
  const result = run(process.platform === 'win32' ? 'docker.exe' : 'docker', ['compose', '-f', composeFile, 'up', '-d'])
  mustOk(result, 'docker compose up failed')
  console.log((result.stdout || '').toString().trim())
}

function pgCtl(bin: string, extraArgs: string[]) {
  return run(join(bin, 'pg_ctl.exe'), ['-D', dataDir, ...extraArgs], {
    env: { ...process.env, PGPASSWORD: dbPassword },
  })
}

function clusterRunning(bin: string): boolean {
  const result = pgCtl(bin, ['status'])
  return result.status === 0
}

function stopLocalPostgres(bin: string) {
  if (!existsSync(dataDir)) {
    console.log('Local PostgreSQL data directory does not exist.')
    return
  }
  if (!clusterRunning(bin)) {
    console.log('Local PostgreSQL cluster is already stopped.')
    return
  }
  const result = pgCtl(bin, ['stop', '-m', 'fast'])
  mustOk(result, 'pg_ctl stop failed')
  console.log('Stopped local PostgreSQL cluster.')
}

function startLocalPostgres(bin: string) {
  mkdirSync(join(serverRoot, '.data'), { recursive: true })
  if (!existsSync(join(dataDir, 'PG_VERSION'))) {
    writeFileSync(passwordFile, `${dbPassword}\n`, { encoding: 'utf8' })
    const initArgs = [
      '-D', dataDir,
      '-U', dbUser,
      '--pwfile', passwordFile,
      '--auth=scram-sha-256',
      '--encoding=UTF8',
    ]
    let init = run(join(bin, 'initdb.exe'), [...initArgs, '--locale=C'])
    if (init.status !== 0) {
      if (existsSync(dataDir)) rmSync(dataDir, { recursive: true, force: true })
      init = run(join(bin, 'initdb.exe'), initArgs)
    }
    mustOk(init, 'initdb failed')
    const confPath = join(dataDir, 'postgresql.conf')
    const conf = readFileSync(confPath, 'utf8')
      .replace(/^#?listen_addresses\s*=.*$/m, "listen_addresses = '127.0.0.1'")
      .replace(/^#?port\s*=.*$/m, `port = ${localPort}`)
    writeFileSync(confPath, conf.endsWith('\n') ? conf : `${conf}\nport = ${localPort}\n`, { encoding: 'utf8' })
    console.log(`Initialized local PostgreSQL cluster at ${dataDir}`)
  }

  if (!clusterRunning(bin)) {
    const start = pgCtl(bin, ['start', '-l', logFile, '-o', `-p ${localPort}`])
    mustOk(start, 'pg_ctl start failed')
    console.log(`Started local PostgreSQL on 127.0.0.1:${localPort}`)
  } else {
    console.log(`Local PostgreSQL cluster already running.`)
  }

  const deadline = Date.now() + 20_000
  while (!canConnect(bin, localPort, 'postgres')) {
    if (Date.now() > deadline) {
      throw new Error('Local PostgreSQL started but login with trainmate/trainmate failed')
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250)
  }
  ensureDatabase(bin, localPort)
}

function npmCommand(commandArgs: string[]) {
  return run(process.platform === 'win32' ? 'npx.cmd' : 'npx', commandArgs, { shell: process.platform === 'win32' })
}

function migrate() {
  const result = npmCommand(['prisma', 'migrate', 'deploy'])
  mustOk(result, 'prisma migrate deploy failed')
  console.log((result.stdout || '').toString().trim() || 'Prisma migrations applied.')
}

function generateClient() {
  const result = npmCommand(['prisma', 'generate'])
  mustOk(result, 'prisma generate failed')
  console.log('Prisma client generated.')
}

const envContents = ensureEnvFile()
const bin = findPostgresBin()

if (shouldStop) {
  if (bin) stopLocalPostgres(bin)
  process.exit(0)
}

generateClient()

if (bin && canConnect(bin, 5432)) {
  writeFileSync(envPath, upsertEnvValue(envContents, 'DATABASE_URL', quoteConn(5432)), { encoding: 'utf8' })
  console.log('Using PostgreSQL on port 5432.')
} else if (dockerAvailable()) {
  startDockerPostgres()
  if (!bin || !canConnect(bin, 5432)) {
    throw new Error('Docker PostgreSQL started but the trainmate role cannot log in yet')
  }
  writeFileSync(envPath, upsertEnvValue(envContents, 'DATABASE_URL', quoteConn(5432)), { encoding: 'utf8' })
} else if (bin) {
  startLocalPostgres(bin)
  writeFileSync(envPath, upsertEnvValue(ensureEnvFile(), 'DATABASE_URL', quoteConn(localPort)), { encoding: 'utf8' })
} else {
  throw new Error('PostgreSQL is not available. Install PostgreSQL 17 or Docker Desktop, then rerun npm run setup.')
}

if (!startOnly) migrate()
console.log('Backend database setup complete.')
