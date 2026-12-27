
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
  } from 'react'
  
  import {
    CheckCircle2,
    XCircle,
    AlertTriangle,
    Info,
    X,
  } from 'lucide-react'
  
  const NotificationContext = createContext(null)
  
  const notificationStyles = {
    success: {
      icon: CheckCircle2,
      color: 'text-green-600',
      background: 'bg-green-50',
      border: 'border-green-200',
      title: 'Berhasil',
    },
    error: {
      icon: XCircle,
      color: 'text-red-600',
      background: 'bg-red-50',
      border: 'border-red-200',
      title: 'Terjadi Kesalahan',
    },
    warning: {
      icon: AlertTriangle,
      color: 'text-amber-600',
      background: 'bg-amber-50',
      border: 'border-amber-200',
      title: 'Perhatian',
    },
    info: {
      icon: Info,
      color: 'text-blue-600',
      background: 'bg-blue-50',
      border: 'border-blue-200',
      title: 'Informasi',
    },
  }
  
  export function useNotification() {
    const context = useContext(NotificationContext)
  
    if (!context) {
      throw new Error(
        'useNotification harus digunakan di dalam NotificationProvider'
      )
    }
  
    return context
  }
  
  export default function NotificationProvider({ children }) {
    const [notification, setNotification] = useState(null)
    const [dialog, setDialog] = useState(null)
  
    const confirmResolver = useRef(null)
  
    const notify = useCallback((message, type = 'success') => {
      setNotification({
        id: Date.now(),
        message,
        type,
      })
    }, [])
  
    useEffect(() => {
      if (!notification) return
  
      const timer = setTimeout(() => {
        setNotification(null)
      }, 3500)
  
      return () => clearTimeout(timer)
    }, [notification])
  
    const confirm = useCallback(({
      title = 'Konfirmasi',
      message = 'Apakah Anda yakin ingin melanjutkan tindakan ini?',
      confirmText = 'Ya, Lanjutkan',
      cancelText = 'Batal',
      variant = 'danger',
    } = {}) => {
      return new Promise((resolve) => {
        confirmResolver.current = resolve
        setDialog({
          title,
          message,
          confirmText,
          cancelText,
          variant,
        })
      })
    }, [])
  
    const handleConfirm = (result) => {
      setDialog(null)
  
      if (confirmResolver.current) {
        confirmResolver.current(result)
        confirmResolver.current = null
      }
    }
  
    const currentStyle = notification
      ? notificationStyles[notification.type] || notificationStyles.info
      : null
  
    const NotificationIcon = currentStyle?.icon
  
    return (
      <NotificationContext.Provider value={{ notify, confirm }}>
        {children}
  
        {/* Toast Notification */}
        {notification && (
          <div className="fixed right-4 top-4 z-[100] w-[calc(100%-2rem)] max-w-sm animate-in slide-in-from-top-2 duration-200">
            <div className={`flex items-start gap-3 rounded-xl border p-4 shadow-lg ${currentStyle.background} ${currentStyle.border}`}>
              <NotificationIcon
                size={22}
                className={`mt-0.5 shrink-0 ${currentStyle.color}`}
              />
  
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${currentStyle.color}`}>
                  {currentStyle.title}
                </p>
                <p className="mt-1 break-words text-sm text-slate-700">
                  {notification.message}
                </p>
              </div>
  
              <button
                onClick={() => setNotification(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-black/5 hover:text-slate-700"
                aria-label="Tutup notifikasi"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        )}
  
        {/* Confirmation Dialog */}
        {dialog && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/50 p-4">
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-full ${
                dialog.variant === 'danger'
                  ? 'bg-red-100 text-red-600'
                  : 'bg-blue-100 text-blue-600'
              }`}>
                {dialog.variant === 'danger'
                  ? <AlertTriangle size={24} />
                  : <Info size={24} />
                }
              </div>
  
              <h3 className="text-lg font-bold text-slate-800">
                {dialog.title}
              </h3>
  
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {dialog.message}
              </p>
  
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  onClick={() => handleConfirm(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  {dialog.cancelText}
                </button>
  
                <button
                  onClick={() => handleConfirm(true)}
                  className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white ${
                    dialog.variant === 'danger'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-[#1E3A5F] hover:bg-[#294d78]'
                  }`}
                >
                  {dialog.confirmText}
                </button>
              </div>
            </div>
          </div>
        )}
      </NotificationContext.Provider>
    )
  }
  