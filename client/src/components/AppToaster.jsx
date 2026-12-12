import { Toaster } from 'react-hot-toast'
import useMediaQuery from '../hooks/useMediaQuery'

/** Bottom-right on desktop; top on phones so toasts never cover a dialog's buttons. */
export default function AppToaster() {
  const isSmall = useMediaQuery('(max-width: 639px)')
  return (
    <Toaster
      position={isSmall ? 'top-center' : 'bottom-right'}
      toastOptions={{
        duration: 3500,
        className: '!text-[13px] !rounded-lg !border !border-neutral-200 !shadow-pop',
        success: { iconTheme: { primary: '#4f46e5', secondary: '#fff' } },
      }}
    />
  )
}
