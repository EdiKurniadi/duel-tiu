import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Terjadi kendala tak terduga saat memuat arena duel.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("DuelTIU ErrorBoundary:", error, info.componentStack);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: "" });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4 text-[#fffdf8]">
          <div className="w-full max-w-md rounded-3xl border border-[#243980] bg-[#101b42] p-7 text-center shadow-2xl space-y-4">
            <AlertTriangle className="mx-auto h-10 w-10 text-[#d6ff43]" />
            <h1 className="text-xl font-extrabold text-[#fffdf8]">
              Koneksi atau Sesi Terganggu
            </h1>
            <p className="text-xs leading-relaxed text-[#dce5ff]/80">
              Data progres lokal kamu tetap aman. Muat ulang halaman untuk kembali ke lobby Duel TIU Instansi.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-3d-lime inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#d6ff43] px-5 text-sm font-extrabold text-[#09112b] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Muat Ulang Arena
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
