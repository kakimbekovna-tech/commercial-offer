"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Send } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  buildShareMessage,
  getProposalPublicUrl,
  telegramShareUrl,
  whatsappShareUrl,
} from "@/lib/url";

type ShareProposalDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string;
  clientName: string;
  title: string;
  whatsapp?: string | null;
};

export function ShareProposalDialog({
  open,
  onOpenChange,
  slug,
  clientName,
  title,
  whatsapp,
}: ShareProposalDialogProps) {
  const url = getProposalPublicUrl(slug);
  const message = buildShareMessage({ clientName, title, url });
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  async function copy(value: string, kind: "link" | "text") {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === "link") {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      } else {
        setCopiedText(true);
        setTimeout(() => setCopiedText(false), 1800);
      }
    } catch {
      // ignore
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Поделиться КП</DialogTitle>
          <DialogDescription>
            Отправьте клиенту короткую ссылку или готовое сообщение в мессенджер.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="share-url">Прямая ссылка</Label>
            <div className="flex gap-2">
              <Input
                id="share-url"
                readOnly
                value={url}
                className="min-w-0 flex-1 font-mono text-xs"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => copy(url, "link")}
                className="shrink-0"
              >
                {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedLink ? "Скопировано" : "Ссылка"}
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="share-msg">Сообщение для клиента</Label>
            <Textarea
              id="share-msg"
              readOnly
              value={message}
              className="min-h-[120px] text-sm"
            />
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => copy(message, "text")}
            >
              {copiedText ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedText ? "Текст скопирован" : "Скопировать текст"}
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button asChild variant="outline">
              <a
                href={whatsappShareUrl(message, whatsapp)}
                target="_blank"
                rel="noreferrer"
              >
                <Send className="h-4 w-4" />
                WhatsApp
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={telegramShareUrl(message)} target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" />
                Telegram
              </a>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
