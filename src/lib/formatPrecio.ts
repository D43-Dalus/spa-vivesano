  export const formatPrecioCLP = (precio: number) => {
    return `$${Math.round(precio).toLocaleString("es-CL")}`;
  };
