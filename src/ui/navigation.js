const query = new URLSearchParams(location.search);
export const missionId = query.get('mission');

export const openMission = id => {
  query.set('mission', id);
  location.search = query;
};
export const openMenu = () => {
  query.delete('mission');
  location.search = query;
};
export const restart = () => location.reload();
