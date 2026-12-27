export const missionId = new URLSearchParams(location.search).get('mission');

export const openMission = id => { location.search = `?mission=${id}`; };
export const openMenu = () => { location.href = location.pathname; };
export const restart = () => location.reload();
