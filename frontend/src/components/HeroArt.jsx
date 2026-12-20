import building from '../assets/jb-group-evening.webp';
import smallBuilding from '../assets/jb-group-evening-small.webp';

export default function HeroArt() {
  return (
    <div className="building-scene">
      <img
        alt="Illustration of the illuminated JB GROUP building in Trincomalee at dusk"
        src={building} srcSet={`${smallBuilding} 920w, ${building} 1536w`}
        sizes="(max-width: 767px) 100vw, (max-width: 1920px) 70vw, 1400px"
        width="1536" height="1024" loading="lazy"
      />
    </div>
  );
}
