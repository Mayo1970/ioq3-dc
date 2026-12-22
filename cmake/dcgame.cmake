option(BUILD_GAME_DC "Build the Dreamcast game modules" OFF)

if(NOT BUILD_GAME_DC)
    return()
endif()

include(utils/set_output_dirs)

set(DC_DIR ${SOURCE_DIR}/dc)
set(DCGAME dcq3)

set(DC_SHARED_SOURCES
    ${SOURCE_DIR}/qcommon/q_math.c
    ${SOURCE_DIR}/qcommon/q_shared.c
    ${DC_DIR}/game/bg_itemlist.c
    ${DC_DIR}/game/bg_misc.c
    ${DC_DIR}/game/bg_pmove.c
    ${DC_DIR}/game/bg_slidemove.c
)

set(DC_GAME_SOURCES
    ${DC_DIR}/game/ai_chat.c
    ${DC_DIR}/game/ai_cmd.c
    ${DC_DIR}/game/ai_dmnet.c
    ${DC_DIR}/game/ai_dmq3.c
    ${DC_DIR}/game/ai_main.c
    ${DC_DIR}/game/ai_team.c
    ${DC_DIR}/game/g_active.c
    ${DC_DIR}/game/g_bot.c
    ${DC_DIR}/game/g_client.c
    ${DC_DIR}/game/g_cmds.c
    ${DC_DIR}/game/g_combat.c
    ${DC_DIR}/game/g_dcutil.c
    ${DC_DIR}/game/g_items.c
    ${DC_DIR}/game/g_main.c
    ${DC_DIR}/game/g_misc.c
    ${DC_DIR}/game/g_missile.c
    ${DC_DIR}/game/g_mover.c
    ${DC_DIR}/game/g_session.c
    ${DC_DIR}/game/g_spawn.c
    ${DC_DIR}/game/g_svcmds.c
    ${DC_DIR}/game/g_target.c
    ${DC_DIR}/game/g_team.c
    ${DC_DIR}/game/g_trigger.c
    ${DC_DIR}/game/g_utils.c
    ${DC_DIR}/game/g_weapon.c
    ${DC_DIR}/shared/dc_info.c
    ${SOURCE_DIR}/game/g_syscalls.c
)

set(DC_CGAME_SOURCES
    ${DC_DIR}/cgame/cg_dc.c
    ${DC_DIR}/cgame/cg_draw.c
    ${DC_DIR}/cgame/cg_effects.c
    ${DC_DIR}/cgame/cg_ents.c
    ${DC_DIR}/cgame/cg_event.c
    ${DC_DIR}/cgame/cg_localents.c
    ${DC_DIR}/cgame/cg_main.c
    ${DC_DIR}/cgame/cg_marks.c
    ${DC_DIR}/cgame/cg_players.c
    ${DC_DIR}/cgame/cg_playerstate.c
    ${DC_DIR}/cgame/cg_predict.c
    ${DC_DIR}/cgame/cg_scoreboard.c
    ${DC_DIR}/cgame/cg_servercmds.c
    ${DC_DIR}/cgame/cg_snapshot.c
    ${DC_DIR}/cgame/cg_view.c
    ${DC_DIR}/cgame/cg_weapons.c
    ${DC_DIR}/cgame/consolecmds.c
    ${DC_DIR}/shared/dc_draw.c
    ${SOURCE_DIR}/cgame/cg_syscalls.c
)

set(DC_UI_SOURCES
    ${DC_DIR}/ui/ui_alert.c
    ${DC_DIR}/ui/ui_arenaopts.c
    ${DC_DIR}/ui/ui_atoms.c
    ${DC_DIR}/ui/ui_backdrop.c
    ${DC_DIR}/ui/ui_botselect.c
    ${DC_DIR}/ui/ui_cheats.c
    ${DC_DIR}/ui/ui_confirm.c
    ${DC_DIR}/ui/ui_controls.c
    ${DC_DIR}/ui/ui_dc.c
    ${DC_DIR}/ui/ui_fade.c
    ${DC_DIR}/ui/ui_field.c
    ${DC_DIR}/ui/ui_gameinfo.c
    ${DC_DIR}/ui/ui_gametype.c
    ${DC_DIR}/ui/ui_keyboard.c
    ${DC_DIR}/ui/ui_lobby.c
    ${DC_DIR}/ui/ui_lords.c
    ${DC_DIR}/ui/ui_pause.c
    ${DC_DIR}/ui/ui_players.c
    ${DC_DIR}/ui/ui_playersettings.c
    ${DC_DIR}/ui/ui_playersetup.c
    ${DC_DIR}/ui/ui_select.c
    ${DC_DIR}/ui/ui_serverinfo.c
    ${DC_DIR}/ui/ui_servers.c
    ${DC_DIR}/ui/ui_setup.c
    ${DC_DIR}/ui/ui_sound.c
    ${DC_DIR}/ui/ui_splevel.c
    ${DC_DIR}/ui/ui_sppostgame.c
    ${DC_DIR}/ui/ui_spskill.c
    ${DC_DIR}/ui/ui_startserver.c
    ${DC_DIR}/ui/ui_title.c
    ${DC_DIR}/shared/dc_draw.c
    ${DC_DIR}/shared/dc_info.c
    ${DC_DIR}/game/bg_itemlist.c
    ${SOURCE_DIR}/qcommon/q_math.c
    ${SOURCE_DIR}/qcommon/q_shared.c
    ${SOURCE_DIR}/ui/ui_syscalls.c
)

add_library(                ${GAME_MODULE}_${DCGAME} SHARED ${DC_GAME_SOURCES} ${DC_SHARED_SOURCES})
target_compile_definitions( ${GAME_MODULE}_${DCGAME} PRIVATE QAGAME)
target_link_libraries(      ${GAME_MODULE}_${DCGAME} PRIVATE ${COMMON_LIBRARIES})
set_target_properties(      ${GAME_MODULE}_${DCGAME} PROPERTIES OUTPUT_NAME ${GAME_MODULE})
set_output_dirs(            ${GAME_MODULE}_${DCGAME} SUBDIRECTORY ${DCGAME})

add_library(                ${CGAME_MODULE}_${DCGAME} SHARED ${DC_CGAME_SOURCES} ${DC_SHARED_SOURCES})
target_compile_definitions( ${CGAME_MODULE}_${DCGAME} PRIVATE CGAME)
target_link_libraries(      ${CGAME_MODULE}_${DCGAME} PRIVATE ${COMMON_LIBRARIES})
set_target_properties(      ${CGAME_MODULE}_${DCGAME} PROPERTIES OUTPUT_NAME ${CGAME_MODULE})
set_output_dirs(            ${CGAME_MODULE}_${DCGAME} SUBDIRECTORY ${DCGAME})

add_library(                ${UI_MODULE}_${DCGAME} SHARED ${DC_UI_SOURCES})
target_compile_definitions( ${UI_MODULE}_${DCGAME} PRIVATE UI)
target_link_libraries(      ${UI_MODULE}_${DCGAME} PRIVATE ${COMMON_LIBRARIES})
set_target_properties(      ${UI_MODULE}_${DCGAME} PROPERTIES OUTPUT_NAME ${UI_MODULE})
set_output_dirs(            ${UI_MODULE}_${DCGAME} SUBDIRECTORY ${DCGAME})
