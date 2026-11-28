"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";

type EntregaItem = {
  id: string;
  descricaoLivre?: string | null;
  ordemServico?: string | null;
  clienteNome?: string | null;
  clienteCidade?: string | null;
  clienteBairro?: string | null;
  adicionais?: { id: string; descricao: string }[];
};

type EntregaCarregamento = {
  id: string;
  destino?: string | null;
  motorista?: { id: string; nome: string } | null;
  caminhao?: { placa: string } | null;
};

type Props = {
  open: boolean;
  item: EntregaItem | null;
  carregamento: EntregaCarregamento | null;
  onClose: () => void;
  onSuccess: (itemId: string) => void;
};

const MAX_BYTES = 2 * 1024 * 1024;

export function ConfirmarEntregaModal({
  open,
  item,
  carregamento,
  onClose,
  onSuccess,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraAtiva, setCameraAtiva] = useState(false);
  const [foto, setFoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [observacao, setObservacao] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  function pararCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraAtiva(false);

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  useEffect(() => {
    if (!open) {
      pararCamera();
      setFoto(null);
      setPreview(null);
      setObservacao("");
      setErro("");
      setCarregando(false);
      setEnviando(false);
    }

    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const scrollY = window.scrollY;
    const html = document.documentElement;
    const body = document.body;

    const previousStyles = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
    };

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";

    return () => {
      html.style.overflow = previousStyles.htmlOverflow;
      body.style.overflow = previousStyles.bodyOverflow;
      body.style.position = previousStyles.bodyPosition;
      body.style.top = previousStyles.bodyTop;
      body.style.left = previousStyles.bodyLeft;
      body.style.right = previousStyles.bodyRight;
      body.style.width = previousStyles.bodyWidth;

      window.scrollTo(0, scrollY);
    };
  }, [open]);

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => {
    if (!cameraAtiva) return;

    const video = videoRef.current;
    const stream = streamRef.current;

    if (!video || !stream) return;

    video.srcObject = stream;

    const iniciarReproducao = () => {
      video.play().catch(() => {
        setErro("Nao foi possivel iniciar a imagem da camera. Tente novamente.");
      });
    };

    video.onloadedmetadata = iniciarReproducao;

    if (video.readyState >= 1) {
      iniciarReproducao();
    }

    return () => {
      video.onloadedmetadata = null;
      video.pause();
      video.srcObject = null;
    };
  }, [cameraAtiva]);
  async function ativarCamera() {
    setErro("");

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Este navegador não oferece acesso à câmera.");
      }

      pararCamera();

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 2560 },
          aspectRatio: { ideal: 0.75 },
        },
      });

      streamRef.current = stream;


      setCameraAtiva(true);
    } catch (error) {
      pararCamera();
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível acessar a câmera."
      );
    }
  }

  async function gerarJPEG(
    canvas: HTMLCanvasElement,
    qualidade: number
  ): Promise<Blob> {
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (resultado) => {
          if (resultado) resolve(resultado);
          else reject(new Error("Não foi possível processar a fotografia."));
        },
        "image/jpeg",
        qualidade
      );
    });

    if (blob.type.toLowerCase() !== "image/jpeg") {
      throw new Error("Não foi possível gerar a fotografia em JPEG neste dispositivo.");
    }

    return blob;
  }
  async function capturarFoto() {
    const video = videoRef.current;

    if (!video || !video.videoWidth || !video.videoHeight) {
      setErro("A câmera ainda não está pronta.");
      return;
    }

    setCarregando(true);
    setErro("");

    try {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Não foi possível processar a imagem.");
      }

      const proporcaoAlvo = 3 / 4;
      let sx = 0;
      let sy = 0;
      let larguraFonte = video.videoWidth;
      let alturaFonte = video.videoHeight;

      if (video.videoWidth / video.videoHeight > proporcaoAlvo) {
        larguraFonte = video.videoHeight * proporcaoAlvo;
        sx = (video.videoWidth - larguraFonte) / 2;
      } else {
        alturaFonte = video.videoWidth / proporcaoAlvo;
        sy = (video.videoHeight - alturaFonte) / 2;
      }

      const maiorLadoOriginal = Math.max(larguraFonte, alturaFonte);
      const resolucoes = [2560, 2400, 2200, 2000, 1800, 1600, 1400, 1200];
      const qualidades = [0.92, 0.88, 0.84, 0.80, 0.76, 0.72, 0.68, 0.64];

      let fotoFinal: Blob | null = null;

      for (const limiteResolucao of resolucoes) {
        const proporcao = Math.min(
          1,
          limiteResolucao / maiorLadoOriginal
        );

        canvas.width = Math.round(larguraFonte * proporcao);
        canvas.height = Math.round(alturaFonte * proporcao);

        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(
          video,
          sx,
          sy,
          larguraFonte,
          alturaFonte,
          0,
          0,
          canvas.width,
          canvas.height
        );

        for (const qualidade of qualidades) {
          const blob = await gerarJPEG(canvas, qualidade);

          if (blob.size <= MAX_BYTES) {
            fotoFinal = blob;
            break;
          }
        }

        if (fotoFinal) break;
      }

      if (!fotoFinal || fotoFinal.size > MAX_BYTES) {
        throw new Error(
          "Não foi possível reduzir a fotografia para 2 MB. Tente capturar novamente."
        );
      }

      setFoto(fotoFinal);
      setPreview(URL.createObjectURL(fotoFinal));
      pararCamera();
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Erro ao capturar a fotografia."
      );
    } finally {
      setCarregando(false);
    }
  }
  async function confirmarEntrega() {
    if (!item || !foto) {
      setErro("A fotografia é obrigatória para concluir a entrega.");
      return;
    }

    setEnviando(true);
    setErro("");

    try {
      const formData = new FormData();
      formData.append(
        "file",
        new File([foto], "comprovante.jpg", { type: "image/jpeg" })
      );
      formData.append("observacao", observacao.trim());

      const response = await fetch(
        `/api/entregas/${encodeURIComponent(item.id)}/comprovante`,
        {
          method: "POST",
          body: formData,
        }
      );

      const resultado = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          resultado.error || `Não foi possível concluir (HTTP ${response.status}).`
        );
      }

      pararCamera();
      onSuccess(item.id);
      onClose();
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Erro ao enviar o comprovante."
      );
    } finally {
      setEnviando(false);
    }
  }

  if (!open || !item || !carregamento) return null;


  return (
    <div
      className="fixed inset-0 z-[10001] flex min-h-dvh items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      {cameraAtiva ? (
        <div
          className="fixed inset-0 z-[10002] flex flex-col bg-black text-white"
          onClick={(event) => event.stopPropagation()}
        >
          <header className="flex items-center justify-between px-5 py-4">
            <span className="font-semibold">Fotografar entrega</span>
            <button
              type="button"
              onClick={pararCamera}
              aria-label="Fechar câmera"
              className="rounded-full bg-white/15 p-3"
            >
              <X className="h-6 w-6" />
            </button>
          </header>

          <div className="flex min-h-0 flex-1 items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="h-full w-full object-cover"
            />
          </div>

          <footer className="flex flex-col items-center gap-3 px-5 pb-8 pt-5">
            <p className="text-center text-sm text-white/80">
              Enquadre o comprovante e toque para fotografar
            </p>
            <Button
              type="button"
              disabled={carregando}
              onClick={() => void capturarFoto()}
              className="h-16 w-16 rounded-full border-4 border-white bg-white text-black hover:bg-gray-200"
            >
              {carregando ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : (
                <Camera className="h-7 w-7" />
              )}
            </Button>
          </footer>
        </div>
      ) : (      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-confirmar-entrega"
        className="flex h-auto max-h-[calc(100dvh-2rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border bg-background shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-center gap-3 border-b p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <Camera className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1">
            <h2 id="titulo-confirmar-entrega" className="font-bold">
              Finalizar entrega
            </h2>
            <p className="text-xs text-muted-foreground">
              Fotografia obrigatória como comprovante
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={enviando}
            aria-label="Fechar"
            className="rounded-md p-2 text-muted-foreground hover:bg-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
          <div className="grid gap-3 rounded-xl border p-3 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Cliente</p>
              <p className="font-semibold">{item.clienteNome || "Não informado"}</p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Ordem de serviço</p>
              <p className="font-medium">{item.ordemServico || "—"}</p>
            </div>

            <div className="sm:col-span-2">
              <p className="text-xs text-muted-foreground">Produto adquirido</p>
              <p className="font-medium">{item.descricaoLivre || "Não informado"}</p>
              {item.adicionais?.length ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Adicionais: {item.adicionais.map((a) => a.descricao).join(", ")}
                </p>
              ) : null}
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Motorista</p>
              <p className="font-medium">{carregamento.motorista?.nome || "—"}</p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Caminhão</p>
              <p className="font-medium">{carregamento.caminhao?.placa || "—"}</p>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">Comprovante fotográfico</p>
              {foto && (
                <span className="flex items-center gap-1 text-xs font-medium text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" />
                  Comprovante carregado
                </span>
              )}
            </div>

            {preview ? (
              <div className="space-y-2">
                <img
                  src={preview}
                  alt="Pré-visualização do comprovante"
                  className="mx-auto h-64 max-h-[35dvh] w-full rounded-xl border bg-black object-contain"
                />
                <p className="text-center text-xs text-muted-foreground">
                  {(foto!.size / 1024).toFixed(0)} KB · WebP
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={enviando}
                  onClick={() => {
                    setFoto(null);
                    setPreview(null);
                    void ativarCamera();
                  }}
                >
                  <RefreshCw className="h-4 w-4" />
                  Tirar outra fotografia
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {cameraAtiva ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      muted
                      playsInline
                      className="mx-auto aspect-[3/4] max-h-[65vh] w-full rounded-xl bg-black object-cover"
                    />
                    <Button
                      type="button"
                      className="w-full"
                      disabled={carregando}
                      onClick={() => void capturarFoto()}
                    >
                      {carregando ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Camera className="h-4 w-4" />
                      )}
                      Capturar fotografia
                    </Button>
                  </>
                ) : (
                  <div className="rounded-xl border border-dashed p-6 text-center">
                    <Camera className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      Ative a câmera para fotografar o comprovante da entrega.
                    </p>
                    <Button
                      type="button"
                      className="mt-4 w-full"
                      onClick={() => void ativarCamera()}
                    >
                      <Camera className="h-4 w-4" />
                      Ativar câmera
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="observacao-entrega" className="mb-2 block text-sm font-medium">
              Observação (opcional)
            </label>
            <textarea
              id="observacao-entrega"
              value={observacao}
              onChange={(event) => setObservacao(event.target.value)}
              maxLength={2000}
              rows={3}
              disabled={enviando}
              placeholder="Ex.: entregue ao responsável no local..."
              className="w-full resize-y rounded-lg border bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            />
          </div>

          {erro && (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {erro}
            </p>
          )}

          <Button type="button" className="sticky bottom-0 z-10 w-full bg-background py-2 sm:static sm:p-0" disabled={!foto || enviando || carregando}
            onClick={() => void confirmarEntrega()}
          >
            {enviando ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Enviando comprovante...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Confirmar conclusão
              </>
            )}
          </Button>
        </div>
      </section>
      )}
    </div>
  );
}
