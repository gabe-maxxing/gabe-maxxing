/* ScreenOS by gabe maxxing. One-sector, read-only BIOS kiosk for an x86 VM.
 * The BIOS supplies the boot drive in DL. Three RAM pages cache all the art.
 * No disk service is called after the display loop begins.
 */
.intel_syntax noprefix
.code16
.section .text
.global _start
.equ CLOCK_LO, 0x046c            /* BIOS data area, timer ticks since midnight */
.equ DELAY, 146                  /* ~8 seconds at 18.2065 ticks/sec */
.equ TAIL, 7*18*512              /* seven tracks plus one sector per frame */
_start:
    ljmp 0, init
init:
    cli
    xor ax, ax
    mov ss, ax
    mov sp, 0x7c00
    mov ds, ax
    cld
    sti

    mov si, 0x1000               /* destinations 1000:0, 2000:0, 3000:0 */
    mov cx, 0x0101               /* first frame, cylinder 1 and sector 1 */
    xor dh, dh                   /* head zero */
load_frame:
    mov es, si
    xor bx, bx
load_track:
    mov ax, 0x0212               /* BIOS read 18 sectors, never crossing a track */
    cmp bx, TAIL
    jne read_ready
    mov al, 1                    /* last 512 bytes, 256 bytes are padding */
read_ready:
    mov bp, 3
retry:
    pusha
    push es
    int 0x13
    pop es
    popa
    jnc loaded
    pusha
    push es
    xor ax, ax                   /* BIOS drive reset only */
    int 0x13
    pop es
    popa
    dec bp
    jnz retry
    mov si, offset error_message
    mov bx, 7
print_error:
    lodsb
    test al, al
    jz idle
    mov ah, 0x0e
    int 0x10
    jmp print_error
idle:
    sti
    hlt
    jmp idle
loaded:
    xor dh, 1
    jnz next_track
    inc ch                       /* both heads visited */
    cmp bx, TAIL
    je next_frame
next_track:
    add bx, 18*512
    jmp load_track
next_frame:
    add si, 0x1000
    cmp si, 0x4000
    jb load_frame

    mov ax, 0x0013               /* mode 13h, 320 x 200 x 256 */
    int 0x10
    mov ax, 0xa000
    mov es, ax
paint:
    xor ax, ax
    mov ah, byte ptr [slot]
    inc ah
    shl ax, 4
    push ds
    mov ds, ax
    cld
    xor si, si
    mov dx, 0x3c8
    xor al, al
    out dx, al                   /* first DAC index */
    inc dx
    mov cx, 768
    rep outsb                    /* 256 x 6-bit RGB triplets */
    xor di, di
    mov cx, 32000
    rep movsw                    /* exactly 64,000 pixels */
    pop ds
reset_time:
    mov ax, word ptr [CLOCK_LO]
    mov word ptr [shown_at], ax
wait_key:
    sti
    hlt                          /* wake on timer or keyboard, no busy loop */
    mov ah, 1
    int 0x16
    jz timer
    xor ah, ah
    int 0x16
    cmp al, ' '
    je toggle
    sub al, '1'
    cmp al, 2
    ja wait_key
select:
    mov byte ptr [slot], al
    jmp paint
toggle:
    xor byte ptr [paused], 1
    jmp reset_time
timer:
    cmp byte ptr [paused], 0
    jne wait_key
    mov ax, word ptr [CLOCK_LO]
    sub ax, word ptr [shown_at]  /* modulo 2^16 */
    cmp ax, DELAY
    jb wait_key
    mov al, byte ptr [slot]
    inc al
    cmp al, 3
    jb select
    xor al, al
    jmp select

slot:          .byte 0
paused:        .byte 0
shown_at:      .word 0
error_message: .asciz "ScreenOS: unreadable slide. Check the VM floppy image."
.org 510,0
.word 0xaa55
