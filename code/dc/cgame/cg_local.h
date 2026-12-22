// Shared declarations of the Dreamcast cgame. One client uses slot 0 of the split-screen arrays.
#ifndef DC_CG_LOCAL_H
#define DC_CG_LOCAL_H

#include "../../qcommon/q_shared.h"
#include "../../renderercommon/tr_types.h"
#include "../shared/dc_public.h"
#include "../../cgame/cg_public.h"
#include "cg_traps.h"
#include "../shared/dc_draw.h"
#include "cg_types.h"

#define SinCos(deg, s, c) ((s) = sin(DEG2RAD(deg)), (c) = cos(DEG2RAD(deg)))
#define DEBUGNAME(x) if (cg_debugEvents->integer) { Com_Printf(x "\n"); }

typedef struct { const char *cmd; void (*function)(void); } consoleCommand_t;

typedef struct {
    int state;
    int *ptr;
    cvar_t *rumble;
} dcLocal_t;

// The parts of the Dreamcast client state that cgame reads directly.
typedef struct {
    int keyCatchers;
    int levelStart;
    int framecount;
    int time;
    int connectPacketCount;
    int demoPlayback;
    int splitScreen;
    int serverId;
    int localNums[MAX_SPLIT];
    int numLocalClients;
    dcLocal_t local[MAX_SPLIT];
    gameState_t gameState;
} dcClient_t;

extern dcClient_t dc_cl;
extern cg_t *g_client;
extern cgs_t cgs;
extern centity_t cg_entities[MAX_GENTITIES];
extern weaponInfo_t cg_weapons[MAX_WEAPONS];
extern itemInfo_t cg_items[MAX_ITEMS];
extern scores_t cg_scores;
extern int g_8c232bdc;
extern int cg_shadowsOn, cg_addMarks, cg_flag54, cg_simpleItems, cg_flag5c, cg_flag60;
extern cvar_t *cg_errorDecay, *cg_nopredict, *cg_showmiss, *cg_predictItems, *cg_blood;
extern cvar_t *cg_synchronousClients, *cg_debugEvents, *cl_paused;

#include "cg_protos.h"

void QDECL Com_DPrintf(const char *fmt, ...) Q_PRINTF_FUNC(1, 2);
void *DC_Alloc(int size);
cvar_t *DC_Cvar(const char *name, const char *def, int flags);
void DC_BindClient(int localNum, int clientNum, cg_t *cg);
int DC_ReadFile(const char *name, void **buffer);
int DC_LoadLcdIcon(const char *name, int flags);
void DC_ShowLcdIcon(int port, int icon);
void DC_Rumble(int port, int type);
void DC_DrawChat(void);
void DC_LoadingStep(void);
void DC_StartMusic(int track);
void DC_StopMusic(void);
int DC_PlayingTrack(void);
qboolean DC_GetServerCommand(int num);
void DC_RenderScene(const refdef_t *fd);
qboolean DC_ConsoleCommand(void);
#define DC_RegisterSound(name) trap_S_RegisterSound(name, qfalse)
#define DC_RegisterModel(name, lod) trap_R_RegisterModel(name)
#endif
