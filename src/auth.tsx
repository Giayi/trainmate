import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  authMode,
  clearSession,
  loginByCodeLocal,
  loginByCodeRemote,
  loginLocal,
  loginRemote,
  logoutRemote,
  readSession,
  registerLocal,
  registerRemote,
  resetPasswordLocal,
  resetPasswordRemote,
  restoreRemoteSession,
  sendCodeLocal,
  sendCodeRemote,
  type AuthMode,
  type AuthUser,
  type CodeLoginInput,
  type CodePurpose,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
  type SendCodeResult,
} from './services/auth'

interface AuthContextValue {
  user: AuthUser | null
  mode: AuthMode
  ready: boolean
  busy: boolean
  login: (input: LoginInput) => Promise<AuthUser>
  register: (input: RegisterInput) => Promise<AuthUser>
  sendCode: (phone: string, purpose: CodePurpose) => Promise<SendCodeResult>
  loginByCode: (input: CodeLoginInput) => Promise<AuthUser>
  resetPassword: (input: ResetPasswordInput) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readSession()?.user ?? null)
  const [ready, setReady] = useState(authMode === 'local')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (authMode !== 'api') return
    let cancelled = false
    restoreRemoteSession()
      .then((result) => {
        if (cancelled) return
        if (result.user) setUser(result.user)
        else if (result.reason === 'anonymous') setUser(null)
        // network 失败时保留本地缓存的登录态，等用户下次操作时再校验
      })
      .finally(() => {
        if (!cancelled) setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (input: LoginInput) => {
    setBusy(true)
    try {
      const next = authMode === 'api' ? await loginRemote(input) : await loginLocal(input)
      setUser(next)
      return next
    } finally {
      setBusy(false)
    }
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    setBusy(true)
    try {
      const next = authMode === 'api' ? await registerRemote(input) : await registerLocal(input)
      setUser(next)
      return next
    } finally {
      setBusy(false)
    }
  }, [])

  const sendCode = useCallback(async (phone: string, purpose: CodePurpose): Promise<SendCodeResult> => {
    return authMode === 'api' ? sendCodeRemote(phone, purpose) : sendCodeLocal(phone, purpose)
  }, [])

  const loginByCode = useCallback(async (input: CodeLoginInput) => {
    setBusy(true)
    try {
      const next = authMode === 'api' ? await loginByCodeRemote(input) : await loginByCodeLocal(input)
      setUser(next)
      return next
    } finally {
      setBusy(false)
    }
  }, [])

  const resetPassword = useCallback(async (input: ResetPasswordInput) => {
    setBusy(true)
    try {
      if (authMode === 'api') await resetPasswordRemote(input)
      else await resetPasswordLocal(input)
    } finally {
      setBusy(false)
    }
  }, [])

  const logout = useCallback(async () => {
    setBusy(true)
    try {
      if (authMode === 'api') await logoutRemote()
      else clearSession()
      setUser(null)
    } finally {
      setBusy(false)
    }
  }, [])

  const value = useMemo(
    () => ({ user, mode: authMode, ready, busy, login, register, sendCode, loginByCode, resetPassword, logout }),
    [user, ready, busy, login, register, sendCode, loginByCode, resetPassword, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
