"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import { useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, Expand } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { leaders } from "@/lib/donation";
import styles from "./leaders-section.module.css";

const roleLabels: Record<string, string> = {
  Reverend: "Révérend",
  Prophete: "Prophète",
};
const roleLabel = (role: string) => roleLabels[role] ?? role;

export function LeadersSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [portraitIndex, setPortraitIndex] = useState<number | null>(null);
  const portraitTrigger = useRef<HTMLButtonElement | null>(null);
  const reduceMotion = useReducedMotion();
  const [viewportRef, carousel] = useEmblaCarousel({
    align: "center",
    loop: leaders.length > 1,
    containScroll: false,
    duration: reduceMotion ? 0 : 28,
  });

  useEffect(() => {
    if (!carousel) return;
    const syncSelection = () => setActiveIndex(carousel.selectedScrollSnap());
    carousel.on("select", syncSelection).on("reInit", syncSelection);
    return () => {
      carousel.off("select", syncSelection).off("reInit", syncSelection);
    };
  }, [carousel]);

  if (!leaders.length) return null;
  const activeLeader = leaders[activeIndex] ?? leaders[0];
  const portrait =
    portraitIndex === null ? null : (leaders[portraitIndex] ?? null);

  function move(direction: number) {
    if (!carousel) return;
    const index =
      (carousel.selectedScrollSnap() + direction + leaders.length) %
      leaders.length;
    carousel.scrollTo(index, Boolean(reduceMotion));
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      carousel?.scrollTo(
        event.key === "Home" ? 0 : leaders.length - 1,
        Boolean(reduceMotion),
      );
    }
  }

  return (
    <section
      id="leaders"
      className="min-w-0 scroll-mt-24 border-t border-border pt-8 sm:pt-10"
      aria-labelledby="leaders-title"
    >
      <header className="flex items-end justify-between gap-5">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase text-teal-700 dark:text-teal-300">
            La vie de l&apos;église
          </p>
          <h2
            id="leaders-title"
            className="mt-2 text-2xl font-semibold leading-tight text-foreground sm:text-3xl"
          >
            Nos responsables
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Une équipe unie dans la foi, au service de la communauté MegVie
            Paris.
          </p>
        </div>
        <p
          className="hidden shrink-0 items-baseline gap-1.5 tabular-nums sm:flex"
          aria-hidden="true"
        >
          <span className="text-3xl font-semibold text-foreground">
            {String(activeIndex + 1).padStart(2, "0")}
          </span>
          <span className="text-sm text-muted-foreground">
            / {String(leaders.length).padStart(2, "0")}
          </span>
        </p>
      </header>

      <div
        className={styles.stage}
        role="region"
        aria-roledescription="carrousel"
        aria-label="Responsables de MegVie Paris"
        tabIndex={0}
        onKeyDown={handleKey}
      >
        <div ref={viewportRef} className={styles.viewport}>
          <div className={styles.track} id="leaders-slides">
            {leaders.map((leader, index) => {
              const isActive = index === activeIndex;
              const relative =
                (index - activeIndex + leaders.length) % leaders.length;
              const direction = relative > leaders.length / 2 ? -1 : 1;
              return (
                <div
                  key={leader.name}
                  className={styles.slide}
                  role="group"
                  aria-roledescription="diapositive"
                  aria-label={`${index + 1} sur ${leaders.length}`}
                  aria-hidden={!isActive}
                  data-active={isActive}
                >
                  <article
                    className={styles.surface}
                    style={
                      {
                        "--leader-scale": isActive ? 1 : 0.86,
                        "--leader-tilt": isActive
                          ? "0deg"
                          : `${direction * -10}deg`,
                        "--leader-lift": isActive ? "0px" : "22px",
                        "--leader-opacity": isActive ? 1 : 0.58,
                      } as CSSProperties
                    }
                  >
                    <div className={styles.photo}>
                      <Image
                        src={leader.image}
                        alt={`Portrait de ${leader.name}`}
                        fill
                        sizes={
                          leader.image.width > leader.image.height
                            ? "(min-width: 768px) 700px, (min-width: 640px) 97vw, 130vw"
                            : "(min-width: 1024px) 450px, (min-width: 640px) 58vw, 78vw"
                        }
                        className="object-cover object-top"
                        draggable={false}
                      />
                    </div>
                    <div className={styles.caption}>
                      <div className="min-w-0">
                        <p className={styles.role}>{roleLabel(leader.role)}</p>
                        <h3 className={styles.name}>{leader.name}</h3>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-11 shrink-0 rounded-full text-muted-foreground hover:text-teal-700 dark:hover:text-teal-300"
                        tabIndex={isActive ? 0 : -1}
                        onClick={(event) => {
                          portraitTrigger.current = event.currentTarget;
                          setPortraitIndex(index);
                        }}
                        title={`Agrandir le portrait de ${leader.name}`}
                        aria-label={`Agrandir le portrait de ${leader.name}`}
                      >
                        <Expand className="size-4" aria-hidden />
                      </Button>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        </div>

        {leaders.length > 1 && (
          <div
            className="flex items-center justify-center gap-3 sm:gap-6"
            role="group"
            aria-label="Navigation des responsables"
          >
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-12 rounded-full"
              disabled={!carousel}
              onClick={() => move(-1)}
              title="Responsable précédent"
              aria-label="Afficher le responsable précédent"
              aria-controls="leaders-slides"
            >
              <ArrowLeft className="size-5" aria-hidden />
            </Button>
            <div className="flex items-center">
              {leaders.map((leader, index) => (
                <button
                  key={leader.name}
                  type="button"
                  disabled={!carousel}
                  className={styles.dot}
                  data-active={index === activeIndex}
                  onClick={() =>
                    carousel?.scrollTo(index, Boolean(reduceMotion))
                  }
                  aria-label={`Afficher ${leader.name}, ${roleLabel(leader.role)}`}
                  aria-current={index === activeIndex ? "true" : undefined}
                  aria-controls="leaders-slides"
                  title={`${leader.name} · ${roleLabel(leader.role)}`}
                >
                  <span aria-hidden="true" />
                </button>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-12 rounded-full"
              disabled={!carousel}
              onClick={() => move(1)}
              title="Responsable suivant"
              aria-label="Afficher le responsable suivant"
              aria-controls="leaders-slides"
            >
              <ArrowRight className="size-5" aria-hidden />
            </Button>
          </div>
        )}
        <p
          className="sr-only"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {activeLeader.name}, {roleLabel(activeLeader.role)}. {activeIndex + 1}{" "}
          sur {leaders.length}.
        </p>
      </div>

      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-sm text-muted-foreground">
          À vos côtés, dans la foi et dans la vie.
        </p>
        <Link
          href="/contact"
          className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium text-foreground transition-colors hover:text-teal-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-600 dark:hover:text-teal-300"
        >
          Contacter l&apos;église{" "}
          <ArrowUpRight className="size-4" aria-hidden />
        </Link>
      </footer>

      <Dialog
        open={portrait !== null}
        onOpenChange={(open) => {
          if (!open) setPortraitIndex(null);
        }}
      >
        <DialogContent
          className="max-h-[94dvh] w-max max-w-[calc(100vw-2rem)] gap-3 p-4 sm:max-w-[min(48rem,calc(100vw-2rem))] sm:p-5"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            portraitTrigger.current?.focus({ preventScroll: true });
          }}
        >
          <DialogHeader>
            <DialogTitle>{portrait?.name}</DialogTitle>
            <DialogDescription>
              {portrait ? roleLabel(portrait.role) : ""} · MegVie Paris
            </DialogDescription>
          </DialogHeader>
          {portrait && (
            <Image
              src={portrait.image}
              alt={`Portrait de ${portrait.name}`}
              sizes="(min-width: 768px) 720px, 94vw"
              className="mx-auto h-auto max-h-[min(70dvh,calc(94dvh-7rem))] w-auto rounded-lg"
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
