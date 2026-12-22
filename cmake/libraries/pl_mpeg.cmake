include(utils/disable_warnings)

set(PL_MPEG_SOURCES ${SOURCE_DIR}/thirdparty/pl_mpeg/pl_mpeg.c)
disable_warnings(${PL_MPEG_SOURCES})
list(APPEND CLIENT_LIBRARY_SOURCES ${PL_MPEG_SOURCES})
